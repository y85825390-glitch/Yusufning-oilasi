import type { Timestamp } from 'firebase/firestore';

export type FamilyRole =
  | 'Ota'
  | 'Ona'
  | 'Farzand'
  | 'Bobo / Buvi'
  | 'Qarindosh'
  | "A'zo";

export type SiteRole = 'admin' | 'member';

export type MadhabType = 'hanafi' | 'shafi';

export type PrayerKey = 'bomdod' | 'peshin' | 'asr' | 'shom' | 'xufton';

export type DeedKey = 'quran' | 'takror' | 'zikr' | 'familyHelp' | 'sadaqa';

export type ActionKey = PrayerKey | DeedKey;

export interface MemberProfile {
  uid: string;
  familyGroup: 'yusufning_oilasi_v2' | 'deleted';
  role: SiteRole;
  displayName: string;
  familyRole: FamilyRole;
  city: string;
  madhab: MadhabType;
  memorizedPora?: number;
  todayDate: string;
  todayPoints: number;
  todayCompletedCount: number;
  totalPoints: number;
  totalPrayersCompleted: number;
  streakDays: number;
  notificationsEnabled: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SiteConfig {
  adminUid: string;
  announcement: string;
  defaultCity: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type TakrorStatus = 'pending' | 'done' | 'missed';

export interface DailyPrayerLog {
  uid: string;
  dateKey: string;
  bomdod: boolean;
  peshin: boolean;
  asr: boolean;
  shom: boolean;
  xufton: boolean;
  quran: boolean;
  takror?: boolean;
  takrorStatus?: TakrorStatus;
  takrorMissedReason?: string;
  zikr: boolean;
  familyHelp: boolean;
  sadaqa: boolean;
  dailyPoints: number;
  completedCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CityCoordinate {
  name: string;
  latitude: number;
  longitude: number;
}

export interface PrayerTimeEntry {
  key: PrayerKey;
  label: string;
  arabicLabel: string;
  timeFormatted: string;
  date: Date;
  points: number;
}
