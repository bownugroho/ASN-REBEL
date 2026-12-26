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
  CharacterProfile,
  DISPLAY_NAME_MAX,
  DISPLAY_NAME_MIN,
  DISPLAY_NAME_REGEX,
  Gender,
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
    return {
      uid: String(d.uid),
      name: String(d.name),
      gender: d.gender as Gender,
      agency: d.agency as AgencyId,
      uniformStyle: d.uniformStyle as UniformStyle,
      hijab: Boolean(d.hijab),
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
}): Promise<CharacterProfile> {
  const cleanedName = sanitizeDisplayName(params.name);
  const validationError = validateCharacterDraft(cleanedName);
  if (validationError) throw new Error(validationError);

  const safeHijab = params.gender === 'female' ? Boolean(params.hijab) : false;
  const safeOrigin: OriginType = params.origin === 'luar_kota' ? 'luar_kota' : 'indramayu';
  const safeCity = (safeOrigin === 'indramayu' ? 'Indramayu' : params.originCity.trim() || 'Bandung').slice(0, 40);
  const safeHousing = (safeOrigin === 'indramayu' ? 'rumah_indramayu' : params.housingId || 'kost_kipas').slice(0, 40);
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
}): Promise<CharacterProfile> {
  const cleanedName = sanitizeDisplayName(params.name);
  const validationError = validateCharacterDraft(cleanedName);
  if (validationError) throw new Error(validationError);

  const safeHijab = params.gender === 'female' ? Boolean(params.hijab) : false;
  const safeOrigin: OriginType = params.origin ?? params.current.origin;
  const safeCity = (safeOrigin === 'indramayu' ? 'Indramayu' : (params.originCity ?? params.current.originCity).trim() || 'Bandung').slice(0, 40);
  const safeHousing = (safeOrigin === 'indramayu' ? 'rumah_indramayu' : (params.housingId ?? params.current.housingId) || 'kost_kipas').slice(0, 40);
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
}): Promise<CharacterProfile> {
  const nextCash = Math.max(0, Math.round(params.current.cash + params.netChange));
  const nextDeductions = Math.max(0, Math.round(params.current.totalDeductions + params.deductionAdded));
  const nextFineCount = params.current.fineCount + (params.isFine ? 1 : 0);
  const nextEnergy = Math.min(100, Math.max(0, Math.round(params.current.energy + (params.energyGain || 0))));
  const path = `characters/${params.current.uid}`;

  try {
    await updateDoc(doc(db, 'characters', params.current.uid), {
      cash: nextCash,
      totalDeductions: nextDeductions,
      fineCount: nextFineCount,
      energy: nextEnergy,
      updatedAt: serverTimestamp(),
    });
    return {
      ...params.current,
      cash: nextCash,
      totalDeductions: nextDeductions,
      fineCount: nextFineCount,
      energy: nextEnergy,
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
