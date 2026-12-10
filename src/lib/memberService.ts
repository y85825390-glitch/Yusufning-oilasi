import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  computeDailyStats,
  createEmptyDailyLog,
  FAMILY_GROUP_ID,
  getTodayDateKey,
  UZBEKISTAN_CITIES,
} from './prayers';
import type {
  ActionKey,
  DailyPrayerLog,
  FamilyRole,
  MadhabType,
  MemberProfile,
} from '../types';

const LOCAL_MEMBER_KEY = 'yusuf_oilasi_member_id';

export function getLocalMemberId(): string | null {
  try {
    return localStorage.getItem(LOCAL_MEMBER_KEY);
  } catch {
    return null;
  }
}

export function setLocalMemberId(memberId: string): void {
  try {
    localStorage.setItem(LOCAL_MEMBER_KEY, memberId);
  } catch {
    // Ignore storage errors
  }
}

export function clearLocalMemberId(): void {
  try {
    localStorage.removeItem(LOCAL_MEMBER_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function generateMemberId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `m_${randomPart}`;
}

export function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  return cleaned.slice(0, 60);
}

export function sanitizeCity(raw: string): string {
  const found = UZBEKISTAN_CITIES.find((c) => c.name === raw);
  return found ? found.name : UZBEKISTAN_CITIES[0].name;
}

export async function fetchMemberProfile(uid: string): Promise<MemberProfile | null> {
  const path = `members/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'members', uid));
    if (!snap.exists()) return null;
    return snap.data() as MemberProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function registerMemberWithNameOnly(params: {
  displayName: string;
  city?: string;
}): Promise<MemberProfile> {
  const todayDate = getTodayDateKey();
  const safeName = sanitizeDisplayName(params.displayName);
  if (safeName.length < 2) {
    throw new Error("Ism sharif kamida 2 ta harfdan iborat bo'lishi kerak.");
  }

  const uid = generateMemberId();
  const safeCity = sanitizeCity(params.city ?? 'Toshkent');

  const memberPayload = {
    uid,
    familyGroup: FAMILY_GROUP_ID,
    displayName: safeName,
    familyRole: "A'zo" as FamilyRole,
    city: safeCity,
    madhab: 'hanafi' as MadhabType,
    memorizedPora: -1,
    todayDate,
    todayPoints: 0,
    todayCompletedCount: 0,
    totalPoints: 0,
    totalPrayersCompleted: 0,
    streakDays: 0,
    notificationsEnabled: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'members', uid), memberPayload);
    setLocalMemberId(uid);

    return {
      uid,
      familyGroup: FAMILY_GROUP_ID,
      displayName: safeName,
      familyRole: "A'zo",
      city: safeCity,
      madhab: 'hanafi',
      memorizedPora: -1,
      todayDate,
      todayPoints: 0,
      todayCompletedCount: 0,
      totalPoints: 0,
      totalPrayersCompleted: 0,
      streakDays: 0,
      notificationsEnabled: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `members/${uid}`);
  }
}

export async function updateMemberSettings(
  uid: string,
  updates: {
    displayName: string;
    familyRole: FamilyRole;
    city: string;
    madhab: MadhabType;
    notificationsEnabled: boolean;
  }
): Promise<void> {
  const safeName = sanitizeDisplayName(updates.displayName);
  if (safeName.length < 2) {
    throw new Error("Ism sharif kamida 2 ta harfdan iborat bo'lishi kerak.");
  }
  const safeCity = sanitizeCity(updates.city);
  const path = `members/${uid}`;
  try {
    await updateDoc(doc(db, 'members', uid), {
      displayName: safeName,
      familyRole: updates.familyRole,
      city: safeCity,
      madhab: updates.madhab,
      notificationsEnabled: updates.notificationsEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMemorizedPora(
  uid: string,
  memorizedPora: number
): Promise<number> {
  const safePora = Math.max(0, Math.min(30, Math.round(memorizedPora)));
  const path = `members/${uid}`;
  try {
    await updateDoc(doc(db, 'members', uid), {
      memorizedPora: safePora,
      updatedAt: serverTimestamp(),
    });
    return safePora;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchDailyLogsForMember(
  uid: string
): Promise<Record<string, DailyPrayerLog>> {
  const path = `members/${uid}/dailyLogs`;
  try {
    const q = query(
      collection(db, 'members', uid, 'dailyLogs'),
      where('uid', '==', uid),
      orderBy('dateKey', 'desc'),
      limit(14)
    );
    const snap = await getDocs(q);
    const map: Record<string, DailyPrayerLog> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data() as DailyPrayerLog;
      map[data.dateKey] = data;
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleDailyAction(params: {
  member: MemberProfile;
  currentLog: DailyPrayerLog | undefined;
  dateKey: string;
  actionKey: ActionKey;
}): Promise<{
  updatedLog: DailyPrayerLog;
  updatedMemberFields: Partial<MemberProfile>;
}> {
  const { member, currentLog, dateKey, actionKey } = params;
  const baseLog = currentLog
    ? { ...currentLog }
    : createEmptyDailyLog(member.uid, dateKey);

  const prevStats = computeDailyStats(baseLog);
  const nextValue = !baseLog[actionKey];
  const nextLog: DailyPrayerLog = {
    ...baseLog,
    [actionKey]: nextValue,
  };
  const nextStats = computeDailyStats(nextLog);
  nextLog.dailyPoints = nextStats.dailyPoints;
  nextLog.completedCount = nextStats.completedCount;

  const deltaPoints = nextStats.dailyPoints - prevStats.dailyPoints;
  const deltaPrayers =
    nextStats.prayersCompletedCount - prevStats.prayersCompletedCount;

  const todayKey = getTodayDateKey();
  const isSelectedToday = dateKey === todayKey;

  const newTotalPoints = Math.max(
    0,
    Math.min(1000000, member.totalPoints + deltaPoints)
  );
  const newTotalPrayers = Math.max(
    0,
    Math.min(100000, member.totalPrayersCompleted + deltaPrayers)
  );

  const nextTodayPoints = isSelectedToday
    ? nextStats.dailyPoints
    : member.todayDate === todayKey
      ? member.todayPoints
      : 0;
  const nextTodayCount = isSelectedToday
    ? nextStats.completedCount
    : member.todayDate === todayKey
      ? member.todayCompletedCount
      : 0;

  let nextStreak = member.streakDays;
  if (isSelectedToday) {
    if (prevStats.completedCount === 0 && nextStats.completedCount > 0) {
      nextStreak = Math.min(3650, member.streakDays + 1);
    } else if (prevStats.completedCount > 0 && nextStats.completedCount === 0) {
      nextStreak = Math.max(0, member.streakDays - 1);
    }
  }

  const logRef = doc(db, 'members', member.uid, 'dailyLogs', dateKey);
  const memberRef = doc(db, 'members', member.uid);

  try {
    const batch = writeBatch(db);
    if (currentLog) {
      batch.update(logRef, {
        [actionKey]: nextValue,
        dailyPoints: nextStats.dailyPoints,
        completedCount: nextStats.completedCount,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(logRef, {
        uid: member.uid,
        dateKey,
        bomdod: nextLog.bomdod,
        peshin: nextLog.peshin,
        asr: nextLog.asr,
        shom: nextLog.shom,
        xufton: nextLog.xufton,
        quran: nextLog.quran,
        takror: Boolean(nextLog.takror),
        zikr: nextLog.zikr,
        familyHelp: nextLog.familyHelp,
        sadaqa: nextLog.sadaqa,
        dailyPoints: nextStats.dailyPoints,
        completedCount: nextStats.completedCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const updatedMemberFields = {
      todayDate: todayKey,
      todayPoints: nextTodayPoints,
      todayCompletedCount: nextTodayCount,
      totalPoints: newTotalPoints,
      totalPrayersCompleted: newTotalPrayers,
      streakDays: nextStreak,
    };

    batch.update(memberRef, {
      ...updatedMemberFields,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      updatedLog: nextLog,
      updatedMemberFields,
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `members/${member.uid}/dailyLogs/${dateKey}`
    );
  }
}
