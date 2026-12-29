import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AgencyId,
  type BodySize,
  CharacterProfile,
  DISPLAY_NAME_MAX,
  DISPLAY_NAME_MIN,
  DISPLAY_NAME_REGEX,
  type FaceShape,
  type FishCatchDef,
  Gender,
  type HairStyle,
  isValidHexColor,
  LeaderboardEntry,
  OriginType,
  sanitizeDisplayName,
  STARTING_CASH,
  UniformStyle,
} from '../shared/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

const STARTER_OUTFITS: UniformStyle[] = ['khaki', 'korpri', 'putih_hitam', 'batik'];

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function loadCharacterProfile(uid: string): Promise<CharacterProfile | null> {
  const path = `characters/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'characters', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    const validAgencies: AgencyId[] = ['pemda', 'kejaksaan', 'pengadilan', 'bpn', 'kpu', 'kemenag', 'guru'];
    const validUniforms: UniformStyle[] = [
      'khaki',
      'korpri',
      'putih_hitam',
      'batik',
      'jas_pejabat',
      'jaket_rebel',
      'kasual_mall',
      'batik_premium',
    ];
    const safeGender: Gender = d.gender === 'female' ? 'female' : 'male';
    const safeAgency: AgencyId = validAgencies.includes(d.agency as AgencyId)
      ? (d.agency as AgencyId)
      : 'pemda';
    const safeUniform: UniformStyle = validUniforms.includes(d.uniformStyle as UniformStyle)
      ? (d.uniformStyle as UniformStyle)
      : 'khaki';
    return {
      uid: String(d.uid),
      name: String(d.name || 'ASN Indramayu'),
      gender: safeGender,
      agency: safeAgency,
      uniformStyle: safeUniform,
      hijab: safeGender === 'female' ? Boolean(d.hijab) : false,
      bodySize: (['slim', 'normal', 'muscular', 'stocky'].includes(String(d.bodySize))
        ? d.bodySize
        : 'normal') as BodySize,
      skinTone: isValidHexColor(d.skinTone) ? d.skinTone : '#dca37c',
      faceShape: (['oval', 'round', 'square', 'diamond'].includes(String(d.faceShape))
        ? d.faceShape
        : 'oval') as FaceShape,
      hairStyle: (['pendek', 'rapi', 'belah_tengah', 'keriting', 'poni', 'kuncir', 'bob', 'panjang'].includes(String(d.hairStyle))
        ? d.hairStyle
        : d.gender === 'female'
          ? 'panjang'
          : 'rapi') as HairStyle,
      hairColor: isValidHexColor(d.hairColor)
        ? d.hairColor
        : d.gender === 'female'
          ? '#4a3122'
          : '#1e242b',
      shirtColor: isValidHexColor(d.shirtColor) ? d.shirtColor : undefined,
      pantsColor: isValidHexColor(d.pantsColor) ? d.pantsColor : undefined,
      origin: (d.origin === 'luar_kota' ? 'luar_kota' : 'indramayu') as OriginType,
      originCity: typeof d.originCity === 'string' && d.originCity.trim() ? d.originCity : 'Indramayu',
      housingId:
        typeof d.housingId === 'string' && d.housingId.trim()
          ? d.housingId
          : d.origin === 'luar_kota'
            ? 'kost_kipas'
            : 'rumah_indramayu',
      cash: Math.round(Number(d.cash ?? STARTING_CASH)),
      xp: Math.round(Number(d.xp ?? 0)),
      rebelScore: Math.round(Number(d.rebelScore ?? 0)),
      missionsCompleted: Math.round(Number(d.missionsCompleted ?? 0)),
      energy: Math.min(100, Math.max(0, Math.round(Number(d.energy ?? 100)))),
      ownedOutfits: Array.isArray(d.ownedOutfits)
        ? (d.ownedOutfits as UniformStyle[])
        : [...STARTER_OUTFITS],
      ownedVehicles: Array.isArray(d.ownedVehicles) ? (d.ownedVehicles as string[]) : [],
      ownedItems: Array.isArray(d.ownedItems) ? (d.ownedItems as string[]) : [],
      fishIds: Array.isArray(d.fishIds) ? (d.fishIds as string[]).slice(0, 30) : [],
      bankBalance: Math.max(0, Math.round(Number(d.bankBalance ?? 0))),
      workdaysCompleted: Math.min(3, Math.max(0, Math.round(Number(d.workdaysCompleted ?? 0)))),
      totalDeductions: Math.round(Number(d.totalDeductions ?? 0)),
      fineCount: Math.round(Number(d.fineCount ?? 0)),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function validateCharacterDraft(name: string): string | null {
  const cleaned = sanitizeDisplayName(name);
  if (cleaned.length < DISPLAY_NAME_MIN) {
    return `Nama karakter minimal ${DISPLAY_NAME_MIN} huruf.`;
  }
  if (cleaned.length > DISPLAY_NAME_MAX) {
    return `Nama karakter maksimal ${DISPLAY_NAME_MAX} huruf.`;
  }
  if (!DISPLAY_NAME_REGEX.test(cleaned)) {
    return 'Gunakan huruf, angka, spasi, titik, atau tanda hubung.';
  }
  return null;
}

export async function createCharacterProfile(params: {
  uid: string;
  name: string;
  gender: Gender;
  agency: AgencyId;
  uniformStyle: UniformStyle;
  hijab: boolean;
  origin: OriginType;
  originCity: string;
  housingId: string;
  bodySize?: BodySize;
  skinTone?: string;
  faceShape?: FaceShape;
  hairStyle?: HairStyle;
  hairColor?: string;
  shirtColor?: string;
  pantsColor?: string;
}): Promise<CharacterProfile> {
  const cleanedName = sanitizeDisplayName(params.name);
  const validationError = validateCharacterDraft(cleanedName);
  if (validationError) throw new Error(validationError);

  const safeHijab = params.gender === 'female' ? Boolean(params.hijab) : false;
  const safeOrigin: OriginType = params.origin === 'luar_kota' ? 'luar_kota' : 'indramayu';
  const safeCity = (safeOrigin === 'indramayu' ? 'Indramayu' : params.originCity.trim() || 'Bandung').slice(0, 40);
  const safeHousing = (safeOrigin === 'indramayu' ? 'rumah_indramayu' : params.housingId || 'kost_kipas').slice(0, 40);
  const safeBodySize: BodySize =
    params.bodySize && ['slim', 'normal', 'muscular', 'stocky'].includes(params.bodySize)
      ? params.bodySize
      : 'normal';
  const safeFaceShape: FaceShape =
    params.faceShape && ['oval', 'round', 'square', 'diamond'].includes(params.faceShape)
      ? params.faceShape
      : 'oval';
  const safeHairStyle: HairStyle =
    params.hairStyle && ['pendek', 'rapi', 'belah_tengah', 'keriting', 'poni', 'kuncir', 'bob', 'panjang'].includes(params.hairStyle)
      ? params.hairStyle
      : params.gender === 'female'
        ? 'panjang'
        : 'rapi';
  const safeSkinTone = isValidHexColor(params.skinTone) ? params.skinTone : '#dca37c';
  const safeHairColor = isValidHexColor(params.hairColor)
    ? params.hairColor
    : params.gender === 'female'
      ? '#4a3122'
      : '#1e242b';
  const safeShirtColor = isValidHexColor(params.shirtColor) ? params.shirtColor : '#c7aa76';
  const safePantsColor = isValidHexColor(params.pantsColor) ? params.pantsColor : '#8e744b';

  const charRef = doc(db, 'characters', params.uid);
  const lbRef = doc(db, 'leaderboard', params.uid);
  const path = `characters/${params.uid}`;

  try {
    const batch = writeBatch(db);
    batch.set(charRef, {
      uid: params.uid,
      name: cleanedName,
      gender: params.gender,
      agency: params.agency,
      uniformStyle: params.uniformStyle,
      hijab: safeHijab,
      bodySize: safeBodySize,
      skinTone: safeSkinTone,
      faceShape: safeFaceShape,
      hairStyle: safeHairStyle,
      hairColor: safeHairColor,
      shirtColor: safeShirtColor,
      pantsColor: safePantsColor,
      origin: safeOrigin,
      originCity: safeCity,
      housingId: safeHousing,
      cash: STARTING_CASH,
      xp: 0,
      rebelScore: 0,
      missionsCompleted: 0,
      energy: 100,
      ownedOutfits: [...STARTER_OUTFITS],
      ownedVehicles: [],
      ownedItems: [],
      fishIds: [],
      bankBalance: 0,
      workdaysCompleted: 0,
      totalDeductions: 0,
      fineCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(lbRef, {
      uid: params.uid,
      name: cleanedName,
      agency: params.agency,
      gender: params.gender,
      rebelScore: 0,
      missionsCompleted: 0,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      uid: params.uid,
      name: cleanedName,
      gender: params.gender,
      agency: params.agency,
      uniformStyle: params.uniformStyle,
      hijab: safeHijab,
      bodySize: safeBodySize,
      skinTone: safeSkinTone,
      faceShape: safeFaceShape,
      hairStyle: safeHairStyle,
      hairColor: safeHairColor,
      shirtColor: safeShirtColor,
      pantsColor: safePantsColor,
      origin: safeOrigin,
      originCity: safeCity,
      housingId: safeHousing,
      cash: STARTING_CASH,
      xp: 0,
      rebelScore: 0,
      missionsCompleted: 0,
      energy: 100,
      ownedOutfits: [...STARTER_OUTFITS],
      ownedVehicles: [],
      ownedItems: [],
      fishIds: [],
      bankBalance: 0,
      workdaysCompleted: 0,
      totalDeductions: 0,
      fineCount: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCharacterAppearance(params: {
  current: CharacterProfile;
  name: string;
  gender: Gender;
  agency: AgencyId;
  uniformStyle: UniformStyle;
  hijab: boolean;
  origin?: OriginType;
  originCity?: string;
  housingId?: string;
  bodySize?: BodySize;
  skinTone?: string;
  faceShape?: FaceShape;
  hairStyle?: HairStyle;
  hairColor?: string;
  shirtColor?: string;
  pantsColor?: string;
}): Promise<CharacterProfile> {
  const cleanedName = sanitizeDisplayName(params.name);
  const validationError = validateCharacterDraft(cleanedName);
  if (validationError) throw new Error(validationError);

  const safeHijab = params.gender === 'female' ? Boolean(params.hijab) : false;
  const safeOrigin: OriginType = params.origin ?? params.current.origin;
  const safeCity = (safeOrigin === 'indramayu' ? 'Indramayu' : (params.originCity ?? params.current.originCity).trim() || 'Bandung').slice(0, 40);
  const safeHousing = (safeOrigin === 'indramayu' ? 'rumah_indramayu' : (params.housingId ?? params.current.housingId) || 'kost_kipas').slice(0, 40);

  const safeBodySize: BodySize =
    params.bodySize && ['slim', 'normal', 'muscular', 'stocky'].includes(params.bodySize)
      ? params.bodySize
      : params.current.bodySize || 'normal';
  const safeFaceShape: FaceShape =
    params.faceShape && ['oval', 'round', 'square', 'diamond'].includes(params.faceShape)
      ? params.faceShape
      : params.current.faceShape || 'oval';
  const safeHairStyle: HairStyle =
    params.hairStyle && ['pendek', 'rapi', 'belah_tengah', 'keriting', 'poni', 'kuncir', 'bob', 'panjang'].includes(params.hairStyle)
      ? params.hairStyle
      : params.current.hairStyle || (params.gender === 'female' ? 'panjang' : 'rapi');
  const safeSkinTone = isValidHexColor(params.skinTone)
    ? params.skinTone
    : params.current.skinTone || '#dca37c';
  const safeHairColor = isValidHexColor(params.hairColor)
    ? params.hairColor
    : params.current.hairColor || (params.gender === 'female' ? '#4a3122' : '#1e242b');
  const safeShirtColor = isValidHexColor(params.shirtColor)
    ? params.shirtColor
    : params.current.shirtColor || '#c7aa76';
  const safePantsColor = isValidHexColor(params.pantsColor)
    ? params.pantsColor
    : params.current.pantsColor || '#8e744b';

  const charRef = doc(db, 'characters', params.current.uid);
  const lbRef = doc(db, 'leaderboard', params.current.uid);
  const path = `characters/${params.current.uid}`;

  try {
    const batch = writeBatch(db);
    batch.update(charRef, {
      name: cleanedName,
      gender: params.gender,
      agency: params.agency,
      uniformStyle: params.uniformStyle,
      hijab: safeHijab,
      bodySize: safeBodySize,
      skinTone: safeSkinTone,
      faceShape: safeFaceShape,
      hairStyle: safeHairStyle,
      hairColor: safeHairColor,
      shirtColor: safeShirtColor,
      pantsColor: safePantsColor,
      origin: safeOrigin,
      originCity: safeCity,
      housingId: safeHousing,
      updatedAt: serverTimestamp(),
    });
    batch.update(lbRef, {
      name: cleanedName,
      agency: params.agency,
      gender: params.gender,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      ...params.current,
      name: cleanedName,
      gender: params.gender,
      agency: params.agency,
      uniformStyle: params.uniformStyle,
      hijab: safeHijab,
      bodySize: safeBodySize,
      skinTone: safeSkinTone,
      faceShape: safeFaceShape,
      hairStyle: safeHairStyle,
      hairColor: safeHairColor,
      shirtColor: safeShirtColor,
      pantsColor: safePantsColor,
      origin: safeOrigin,
      originCity: safeCity,
      housingId: safeHousing,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveMissionReward(params: {
  current: CharacterProfile;
  rewardCash: number;
  rewardXp: number;
  rewardRebel: number;
  energyCost: number;
}): Promise<CharacterProfile> {
  const nextCash = params.current.cash + Math.max(0, Math.min(600000, Math.round(params.rewardCash)));
  const nextXp = params.current.xp + Math.max(0, Math.min(1200, Math.round(params.rewardXp)));
  const nextRebel = params.current.rebelScore + Math.max(0, Math.min(500, Math.round(params.rewardRebel)));
  const nextMissions = params.current.missionsCompleted + 1;
  const nextEnergy = Math.max(10, Math.min(100, Math.round(params.current.energy - params.energyCost)));

  const charRef = doc(db, 'characters', params.current.uid);
  const lbRef = doc(db, 'leaderboard', params.current.uid);
  const path = `characters/${params.current.uid}`;

  try {
    const batch = writeBatch(db);
    batch.update(charRef, {
      cash: nextCash,
      xp: nextXp,
      rebelScore: nextRebel,
      missionsCompleted: nextMissions,
      energy: nextEnergy,
      updatedAt: serverTimestamp(),
    });
    batch.update(lbRef, {
      rebelScore: nextRebel,
      missionsCompleted: nextMissions,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      ...params.current,
      cash: nextCash,
      xp: nextXp,
      rebelScore: nextRebel,
      missionsCompleted: nextMissions,
      energy: nextEnergy,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveShopPurchase(params: {
  current: CharacterProfile;
  cost: number;
  energyGain?: number;
  rebelGain?: number;
  unlockOutfit?: UniformStyle;
  addItemId?: string;
  addVehicleId?: string;
  equipOutfit?: UniformStyle;
  housingId?: string;
}): Promise<CharacterProfile> {
  const safeCost = Math.max(0, Math.round(params.cost));
  if (params.current.cash < safeCost) {
    throw new Error('Saldo Rupiah tidak cukup.');
  }
  const nextCash = params.current.cash - safeCost;
  const nextEnergy = Math.min(100, Math.max(0, Math.round(params.current.energy + (params.energyGain || 0))));
  const nextRebel = params.current.rebelScore + Math.max(0, Math.min(100, Math.round(params.rebelGain || 0)));

  const nextOutfits = params.unlockOutfit && !params.current.ownedOutfits.includes(params.unlockOutfit)
    ? [...params.current.ownedOutfits, params.unlockOutfit].slice(0, 16)
    : params.current.ownedOutfits;

  const nextVehicles = params.addVehicleId && !params.current.ownedVehicles.includes(params.addVehicleId)
    ? [...params.current.ownedVehicles, params.addVehicleId].slice(0, 20)
    : params.current.ownedVehicles;

  const nextItems = params.addItemId && !params.current.ownedItems.includes(params.addItemId)
    ? [...params.current.ownedItems, params.addItemId].slice(0, 30)
    : params.current.ownedItems;

  const nextUniform = params.equipOutfit || params.current.uniformStyle;
  const nextHousing = (params.housingId || params.current.housingId || 'rumah_indramayu').slice(0, 40);
  const charRef = doc(db, 'characters', params.current.uid);
  const lbRef = doc(db, 'leaderboard', params.current.uid);
  const path = `characters/${params.current.uid}`;

  try {
    const batch = writeBatch(db);
    batch.update(charRef, {
      cash: nextCash,
      energy: nextEnergy,
      rebelScore: nextRebel,
      ownedOutfits: nextOutfits,
      ownedVehicles: nextVehicles,
      ownedItems: nextItems,
      uniformStyle: nextUniform,
      housingId: nextHousing,
      updatedAt: serverTimestamp(),
    });
    if (nextRebel !== params.current.rebelScore) {
      batch.update(lbRef, {
        rebelScore: nextRebel,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    return {
      ...params.current,
      cash: nextCash,
      energy: nextEnergy,
      rebelScore: nextRebel,
      ownedOutfits: nextOutfits,
      ownedVehicles: nextVehicles,
      ownedItems: nextItems,
      uniformStyle: nextUniform,
      housingId: nextHousing,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveSalaryAdjustment(params: {
  current: CharacterProfile;
  netChange: number;
  deductionAdded: number;
  isFine?: boolean;
  energyGain?: number;
  workdaysCompleted?: number;
}): Promise<CharacterProfile> {
  const nextCash = Math.max(0, Math.round(params.current.cash + params.netChange));
  const nextDeductions = Math.max(0, Math.round(params.current.totalDeductions + params.deductionAdded));
  const nextFineCount = params.current.fineCount + (params.isFine ? 1 : 0);
  const nextEnergy = Math.min(100, Math.max(0, Math.round(params.current.energy + (params.energyGain || 0))));
  const nextWorkdays =
    params.workdaysCompleted !== undefined
      ? Math.min(3, Math.max(0, Math.round(params.workdaysCompleted)))
      : params.current.workdaysCompleted;
  const path = `characters/${params.current.uid}`;

  try {
    await updateDoc(doc(db, 'characters', params.current.uid), {
      cash: nextCash,
      totalDeductions: nextDeductions,
      fineCount: nextFineCount,
      energy: nextEnergy,
      workdaysCompleted: nextWorkdays,
      updatedAt: serverTimestamp(),
    });
    return {
      ...params.current,
      cash: nextCash,
      totalDeductions: nextDeductions,
      fineCount: nextFineCount,
      energy: nextEnergy,
      workdaysCompleted: nextWorkdays,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveBankTransfer(params: {
  current: CharacterProfile;
  amount: number;
  direction: 'deposit' | 'withdraw';
}): Promise<CharacterProfile> {
  const amt = Math.max(0, Math.floor(params.amount));
  if (amt <= 0) throw new Error('Nominal transaksi harus lebih dari Rp 0.');
  const curCash = Math.max(0, Math.round(params.current.cash));
  const curBank = Math.max(0, Math.round(params.current.bankBalance || 0));

  let nextCash = curCash;
  let nextBank = curBank;
  if (params.direction === 'deposit') {
    if (amt > curCash) throw new Error('Uang tunai di dompet tidak cukup.');
    nextCash = curCash - amt;
    nextBank = curBank + amt;
  } else {
    if (amt > curBank) throw new Error('Saldo Bank BRI tidak cukup.');
    nextBank = curBank - amt;
    nextCash = curCash + amt;
  }
  const path = `characters/${params.current.uid}`;
  try {
    await updateDoc(doc(db, 'characters', params.current.uid), {
      cash: nextCash,
      bankBalance: nextBank,
      updatedAt: serverTimestamp(),
    });
    return {
      ...params.current,
      cash: nextCash,
      bankBalance: nextBank,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCatchFish(params: {
  current: CharacterProfile;
  fish: FishCatchDef;
  energyCost?: number;
}): Promise<CharacterProfile> {
  const existing = Array.isArray(params.current.fishIds) ? params.current.fishIds : [];
  if (existing.length >= 30) {
    throw new Error('Keranjang ikan penuh (maks. 30 ekor)! Jual dulu ke Pasar Ikan Karangsong.');
  }
  const nextFishIds = [...existing, params.fish.id].slice(0, 30);
  const nextXp = params.current.xp + Math.max(0, Math.min(200, Math.round(params.fish.xp)));
  const nextEnergy = Math.max(5, Math.min(100, Math.round(params.current.energy - (params.energyCost ?? 6))));
  const path = `characters/${params.current.uid}`;

  try {
    await updateDoc(doc(db, 'characters', params.current.uid), {
      fishIds: nextFishIds,
      xp: nextXp,
      energy: nextEnergy,
      updatedAt: serverTimestamp(),
    });
    return {
      ...params.current,
      fishIds: nextFishIds,
      xp: nextXp,
      energy: nextEnergy,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveSellFish(params: {
  current: CharacterProfile;
  fishIdsRemaining: string[];
  payout: number;
}): Promise<CharacterProfile> {
  const safePayout = Math.max(0, Math.min(4500000, Math.round(params.payout)));
  const nextCash = params.current.cash + safePayout;
  const nextFishIds = params.fishIdsRemaining.slice(0, 30);
  const path = `characters/${params.current.uid}`;

  try {
    await updateDoc(doc(db, 'characters', params.current.uid), {
      cash: nextCash,
      fishIds: nextFishIds,
      updatedAt: serverTimestamp(),
    });
    return {
      ...params.current,
      cash: nextCash,
      fishIds: nextFishIds,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveP2pMoneyChange(params: {
  current: CharacterProfile;
  delta: number;
}): Promise<CharacterProfile> {
  const safeDelta = Math.max(-5000000, Math.min(5000000, Math.round(params.delta)));
  const nextCash = Math.max(0, Math.min(999999999, Math.round(params.current.cash + safeDelta)));
  const path = `characters/${params.current.uid}`;
  try {
    await updateDoc(doc(db, 'characters', params.current.uid), {
      cash: nextCash,
      updatedAt: serverTimestamp(),
    });
    return { ...params.current, cash: nextCash };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveP2pTradeSwap(params: {
  current: CharacterProfile;
  giveIds: string[];
  receiveIds: string[];
}): Promise<CharacterProfile> {
  const nextOwned = [...(params.current.ownedItems || [])];
  const nextFish = [...(params.current.fishIds || [])];

  const removeOne = (arr: string[], id: string): boolean => {
    const idx = arr.indexOf(id);
    if (idx === -1) return false;
    arr.splice(idx, 1);
    return true;
  };

  for (const id of params.giveIds) {
    if (id.startsWith('fish_')) {
      removeOne(nextFish, id);
    } else {
      removeOne(nextOwned, id);
    }
  }
  for (const id of params.receiveIds) {
    if (id.startsWith('fish_')) {
      if (nextFish.length < 30) nextFish.push(id);
    } else {
      if (nextOwned.length < 30) nextOwned.push(id);
    }
  }

  const path = `characters/${params.current.uid}`;
  try {
    await updateDoc(doc(db, 'characters', params.current.uid), {
      ownedItems: nextOwned.slice(0, 30),
      fishIds: nextFish.slice(0, 30),
      updatedAt: serverTimestamp(),
    });
    return {
      ...params.current,
      ownedItems: nextOwned.slice(0, 30),
      fishIds: nextFish.slice(0, 30),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      orderBy('rebelScore', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        uid: String(d.uid),
        name: String(d.name),
        agency: d.agency as AgencyId,
        gender: d.gender as Gender,
        rebelScore: Number(d.rebelScore ?? 0),
        missionsCompleted: Number(d.missionsCompleted ?? 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
