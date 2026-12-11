import {
  collection,
  deleteDoc,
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
  SiteConfig,
  SiteRole,
} from '../types';

const LOCAL_MEMBER_KEY = 'yusuf_oilasi_v2_member_id';
const LOCAL_ADMIN_SECRET_KEY = 'yusuf_oilasi_v2_admin_secret';

// Clean up any legacy pre-reset storage key automatically
try {
  localStorage.removeItem('yusuf_oilasi_member_id');
} catch {
  // Ignore storage errors
}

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

export function getLocalAdminSecret(): string | null {
  try {
    return localStorage.getItem(LOCAL_ADMIN_SECRET_KEY);
  } catch {
    return null;
  }
}

export function setLocalAdminSecret(secret: string): void {
  try {
    localStorage.setItem(LOCAL_ADMIN_SECRET_KEY, secret);
  } catch {
    // Ignore storage errors
  }
}

export function clearLocalAdminSecret(): void {
  try {
    localStorage.removeItem(LOCAL_ADMIN_SECRET_KEY);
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

function generateAdminSecret(): string {
  const part1 =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}${Math.random().toString(36).slice(2)}`;
  const part2 =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Math.random().toString(36).slice(2)}${Date.now()}`;
  return `${part1}${part2}`.slice(0, 48);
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
    const data = snap.data() as MemberProfile;
    if (data.familyGroup !== FAMILY_GROUP_ID) return null;
    return data;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchSiteConfig(): Promise<SiteConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'system', 'adminConfig'));
    if (!snap.exists()) return null;
    return snap.data() as SiteConfig;
  } catch {
    return null;
  }
}

export async function registerMemberWithNameOnly(params: {
  displayName: string;
  familyRole?: FamilyRole;
  city?: string;
}): Promise<MemberProfile> {
  const todayDate = getTodayDateKey();
  const safeName = sanitizeDisplayName(params.displayName);
  if (safeName.length < 2) {
    throw new Error("Ism sharif kamida 2 ta harfdan iborat bo'lishi kerak.");
  }

  const uid = generateMemberId();
  const safeCity = sanitizeCity(params.city ?? 'Toshkent');
  const safeFamilyRole: FamilyRole = params.familyRole ?? "A'zo";

  // Check whether an admin already exists
  const existingConfig = await fetchSiteConfig();
  const shouldClaimAdmin = !existingConfig;

  const buildProfilePayload = (role: SiteRole) => ({
    uid,
    familyGroup: FAMILY_GROUP_ID,
    role,
    displayName: safeName,
    familyRole: safeFamilyRole,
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
  });

  if (shouldClaimAdmin) {
    const adminSecret = generateAdminSecret();
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'members', uid), buildProfilePayload('admin'));
      batch.set(doc(db, 'system', 'adminSecret'), {
        adminUid: uid,
        adminSecret,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'system', 'adminConfig'), {
        adminUid: uid,
        announcement: '',
        defaultCity: safeCity,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      setLocalMemberId(uid);
      setLocalAdminSecret(adminSecret);

      return {
        uid,
        familyGroup: FAMILY_GROUP_ID,
        role: 'admin',
        displayName: safeName,
        familyRole: safeFamilyRole,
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
    } catch {
      // Another user claimed admin simultaneously; fall through to regular member creation
    }
  }

  try {
    await setDoc(doc(db, 'members', uid), buildProfilePayload('member'));
    setLocalMemberId(uid);

    return {
      uid,
      familyGroup: FAMILY_GROUP_ID,
      role: 'member',
      displayName: safeName,
      familyRole: safeFamilyRole,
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

export async function adminUpdateSiteConfig(params: {
  announcement: string;
  defaultCity: string;
}): Promise<void> {
  const adminSecret = getLocalAdminSecret();
  if (!adminSecret) {
    throw new Error("Admin ruxsati topilmadi.");
  }

  const safeAnnouncement = params.announcement.trim().slice(0, 240);
  const safeCity = sanitizeCity(params.defaultCity);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'system', 'adminGate'), {
      adminAuthToken: adminSecret,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'system', 'adminConfig'), {
      announcement: safeAnnouncement,
      defaultCity: safeCity,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'system/adminConfig');
  }
}

export async function adminDeleteMember(targetUid: string): Promise<void> {
  const adminSecret = getLocalAdminSecret();
  if (!adminSecret) {
    throw new Error("Admin ruxsati topilmadi.");
  }

  try {
    // 1. Atomically mark member deleted using adminGate
    const batch = writeBatch(db);
    batch.set(doc(db, 'system', 'adminGate'), {
      adminAuthToken: adminSecret,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'members', targetUid), {
      familyGroup: 'deleted',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    // 2. Delete member's dailyLogs if any
    const logsSnap = await getDocs(
      query(
        collection(db, 'members', targetUid, 'dailyLogs'),
        where('uid', '==', targetUid),
        limit(50)
      )
    );
    if (!logsSnap.empty) {
      const delLogsBatch = writeBatch(db);
      logsSnap.forEach((d) => delLogsBatch.delete(d.ref));
      await delLogsBatch.commit();
    }

    // 3. Delete member document permanently
    await deleteDoc(doc(db, 'members', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `members/${targetUid}`);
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
    ...(actionKey === 'takror'
      ? {
          takrorStatus: nextValue ? ('done' as const) : ('pending' as const),
          takrorMissedReason: '',
        }
      : {}),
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
        ...(actionKey === 'takror'
          ? {
              takrorStatus: nextLog.takrorStatus,
              takrorMissedReason: '',
            }
          : {}),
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
        takrorStatus: nextLog.takrorStatus ?? (nextLog.takror ? 'done' : 'pending'),
        takrorMissedReason: nextLog.takrorMissedReason ?? '',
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

export async function recordDailyTakrorOutcome(params: {
  member: MemberProfile;
  currentLog: DailyPrayerLog | undefined;
  dateKey: string;
  status: 'done' | 'missed';
  missedReason?: string;
}): Promise<{
  updatedLog: DailyPrayerLog;
  updatedMemberFields: Partial<MemberProfile>;
}> {
  const { member, currentLog, dateKey, status, missedReason } = params;
  const cleanReason = (missedReason ?? '').trim().replace(/\s+/g, ' ').slice(0, 240);

  if (status === 'missed' && cleanReason.length < 3) {
    throw new Error(
      "Takror qilmaganingiz sababini kamida 3 ta harf bilan yozing."
    );
  }

  const baseLog = currentLog
    ? { ...currentLog }
    : createEmptyDailyLog(member.uid, dateKey);

  const prevStats = computeDailyStats(baseLog);
  const nextTakror = status === 'done';
  const nextReason = status === 'missed' ? cleanReason : '';

  const nextLog: DailyPrayerLog = {
    ...baseLog,
    takror: nextTakror,
    takrorStatus: status,
    takrorMissedReason: nextReason,
  };

  const nextStats = computeDailyStats(nextLog);
  nextLog.dailyPoints = nextStats.dailyPoints;
  nextLog.completedCount = nextStats.completedCount;

  const deltaPoints = nextStats.dailyPoints - prevStats.dailyPoints;
  const todayKey = getTodayDateKey();
  const isSelectedToday = dateKey === todayKey;

  const newTotalPoints = Math.max(
    0,
    Math.min(1000000, member.totalPoints + deltaPoints)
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
        takror: nextTakror,
        takrorStatus: status,
        takrorMissedReason: nextReason,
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
        takror: nextTakror,
        takrorStatus: status,
        takrorMissedReason: nextReason,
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
      totalPrayersCompleted: member.totalPrayersCompleted,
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
