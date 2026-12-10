import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';
import type {
  ActionKey,
  CityCoordinate,
  DailyPrayerLog,
  DeedKey,
  FamilyRole,
  MadhabType,
  PrayerKey,
  PrayerTimeEntry,
} from '../types';

export const FAMILY_GROUP_ID = 'yusufning_oilasi_v2' as const;

export const FAMILY_ROLES: FamilyRole[] = [
  'Ota',
  'Ona',
  'Farzand',
  'Bobo / Buvi',
  'Qarindosh',
  "A'zo",
];

export const UZBEKISTAN_CITIES: CityCoordinate[] = [
  { name: 'Toshkent', latitude: 41.2995, longitude: 69.2401 },
  { name: 'Samarqand', latitude: 39.6542, longitude: 66.9597 },
  { name: 'Buxoro', latitude: 39.7747, longitude: 64.4286 },
  { name: 'Andijon', latitude: 40.7821, longitude: 72.3442 },
  { name: 'Namangan', latitude: 40.9983, longitude: 71.6726 },
  { name: "Farg'ona", latitude: 40.3864, longitude: 71.7864 },
  { name: 'Nukus', latitude: 42.4619, longitude: 59.6166 },
  { name: 'Qarshi', latitude: 38.8606, longitude: 65.7891 },
  { name: 'Urganch', latitude: 41.55, longitude: 60.6333 },
  { name: 'Termiz', latitude: 37.2242, longitude: 67.2783 },
  { name: 'Jizzax', latitude: 40.1158, longitude: 67.8422 },
  { name: 'Navoiy', latitude: 40.0844, longitude: 65.3792 },
  { name: 'Guliston', latitude: 40.4897, longitude: 68.7842 },
];

export const PRAYER_POINTS: Record<PrayerKey, number> = {
  bomdod: 20,
  peshin: 20,
  asr: 20,
  shom: 20,
  xufton: 20,
};

export const DEED_ITEMS: {
  key: Exclude<DeedKey, 'takror'>;
  label: string;
  description: string;
  points: number;
}[] = [
  {
    key: 'quran',
    label: "Qur'on tilovati",
    description: 'Kamida 10 oyat yoki 1 sahifa tilovat qilish',
    points: 15,
  },
  {
    key: 'zikr',
    label: 'Tonggi va kechki zikrlar',
    description: 'Subhanalloh, Alhamdulillah, Allohu Akbar tasbehlari',
    points: 10,
  },
  {
    key: 'familyHelp',
    label: 'Oila va ota-onaga yordam',
    description: "Yaqinlar ko'nglini olish yoki uy ishlarida ko'maklashish",
    points: 15,
  },
  {
    key: 'sadaqa',
    label: 'Sadaqa va yaxshilik',
    description: 'Xayrli amal, tabassum yoki muhtojga yordam',
    points: 10,
  },
];

export const TAKROR_POINTS = 15;

export const ACTION_POINTS: Record<ActionKey, number> = {
  bomdod: 20,
  peshin: 20,
  asr: 20,
  shom: 20,
  xufton: 20,
  quran: 15,
  takror: TAKROR_POINTS,
  zikr: 10,
  familyHelp: 15,
  sadaqa: 10,
};

export const MAX_DAILY_POINTS = 165;
export const MAX_DAILY_ITEMS = 10;

export interface QuranTakrorPlan {
  memorizedPora: number;
  totalMemorizedPages: number;
  required: boolean;
  minDailyPages: number;
  maxDailyPages: number;
  summaryText: string;
}

export function calculateQuranTakrorPlan(memorizedPora: number): QuranTakrorPlan {
  const safePora = Math.max(0, Math.min(30, Math.round(memorizedPora)));
  if (safePora <= 0) {
    return {
      memorizedPora: 0,
      totalMemorizedPages: 0,
      required: false,
      minDailyPages: 0,
      maxDailyPages: 0,
      summaryText:
        "Siz hali yod olmagansiz — kunlik Qur'on takrori shart emas.",
    };
  }

  const totalMemorizedPages = safePora * 20;
  const tenthPages = Math.max(1, Math.round(totalMemorizedPages / 10));

  const minDailyPages =
    safePora <= 5 ? 1 : Math.max(2, Math.floor(tenthPages / 3));
  const maxDailyPages =
    safePora <= 5
      ? Math.max(2, Math.ceil(safePora * 1.25))
      : Math.max(minDailyPages + 1, tenthPages);

  return {
    memorizedPora: safePora,
    totalMemorizedPages,
    required: true,
    minDailyPages,
    maxDailyPages,
    summaryText: `Demak, siz kuniga ${minDailyPages} bet, agar qurbingiz yetsa ${maxDailyPages} betgacha takror qilishingiz kerak ekan.`,
  };
}

export function getTodayDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLast7Days(baseDate: Date = new Date()): {
  dateKey: string;
  dayShort: string;
  dayNum: string;
  isToday: boolean;
}[] {
  const dayNames = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'];
  const result = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() - i);
    result.push({
      dateKey: getTodayDateKey(d),
      dayShort: dayNames[d.getDay()],
      dayNum: String(d.getDate()),
      isToday: i === 0,
    });
  }
  return result;
}

export function formatTimeHHMM(date: Date): string {
  return date.toLocaleTimeString('uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function calculatePrayerSchedule(
  cityName: string,
  madhab: MadhabType = 'hanafi',
  now: Date = new Date()
): {
  city: CityCoordinate;
  sunrise: string;
  entries: PrayerTimeEntry[];
  nextPrayer: PrayerTimeEntry | null;
  currentPrayerKey: PrayerKey | null;
  countdownText: string;
} {
  const city =
    UZBEKISTAN_CITIES.find((c) => c.name === cityName) ?? UZBEKISTAN_CITIES[0];
  const coordinates = new Coordinates(city.latitude, city.longitude);
  const params = CalculationMethod.MuslimWorldLeague();
  params.madhab = madhab === 'shafi' ? Madhab.Shafi : Madhab.Hanafi;

  const todayTimes = new PrayerTimes(coordinates, now, params);

  const entries: PrayerTimeEntry[] = [
    {
      key: 'bomdod',
      label: 'Bomdod',
      arabicLabel: 'Fajr',
      timeFormatted: formatTimeHHMM(todayTimes.fajr),
      date: todayTimes.fajr,
      points: PRAYER_POINTS.bomdod,
    },
    {
      key: 'peshin',
      label: 'Peshin',
      arabicLabel: 'Dhuhr',
      timeFormatted: formatTimeHHMM(todayTimes.dhuhr),
      date: todayTimes.dhuhr,
      points: PRAYER_POINTS.peshin,
    },
    {
      key: 'asr',
      label: 'Asr',
      arabicLabel: 'Asr',
      timeFormatted: formatTimeHHMM(todayTimes.asr),
      date: todayTimes.asr,
      points: PRAYER_POINTS.asr,
    },
    {
      key: 'shom',
      label: 'Shom',
      arabicLabel: 'Maghrib',
      timeFormatted: formatTimeHHMM(todayTimes.maghrib),
      date: todayTimes.maghrib,
      points: PRAYER_POINTS.shom,
    },
    {
      key: 'xufton',
      label: 'Xufton',
      arabicLabel: 'Isha',
      timeFormatted: formatTimeHHMM(todayTimes.isha),
      date: todayTimes.isha,
      points: PRAYER_POINTS.xufton,
    },
  ];

  let nextPrayer: PrayerTimeEntry | null =
    entries.find((entry) => entry.date.getTime() > now.getTime()) ?? null;
  let targetTime = nextPrayer?.date.getTime();

  if (!nextPrayer) {
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    const tomorrowTimes = new PrayerTimes(coordinates, tomorrow, params);
    nextPrayer = {
      key: 'bomdod',
      label: 'Bomdod (Ertaga)',
      arabicLabel: 'Fajr',
      timeFormatted: formatTimeHHMM(tomorrowTimes.fajr),
      date: tomorrowTimes.fajr,
      points: PRAYER_POINTS.bomdod,
    };
    targetTime = tomorrowTimes.fajr.getTime();
  }

  let currentPrayerKey: PrayerKey | null = null;
  for (let i = entries.length - 1; i >= 0; i--) {
    if (now.getTime() >= entries[i].date.getTime()) {
      currentPrayerKey = entries[i].key;
      break;
    }
  }

  const diffMs = Math.max(0, (targetTime ?? now.getTime()) - now.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const countdownText = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(
    2,
    '0'
  )}:${String(seconds).padStart(2, '0')}`;

  return {
    city,
    sunrise: formatTimeHHMM(todayTimes.sunrise),
    entries,
    nextPrayer,
    currentPrayerKey,
    countdownText,
  };
}

export function createEmptyDailyLog(uid: string, dateKey: string): DailyPrayerLog {
  return {
    uid,
    dateKey,
    bomdod: false,
    peshin: false,
    asr: false,
    shom: false,
    xufton: false,
    quran: false,
    takror: false,
    takrorStatus: 'pending',
    takrorMissedReason: '',
    zikr: false,
    familyHelp: false,
    sadaqa: false,
    dailyPoints: 0,
    completedCount: 0,
  };
}

export function computeDailyStats(log: DailyPrayerLog): {
  dailyPoints: number;
  completedCount: number;
  prayersCompletedCount: number;
} {
  const keys: ActionKey[] = [
    'bomdod',
    'peshin',
    'asr',
    'shom',
    'xufton',
    'quran',
    'takror',
    'zikr',
    'familyHelp',
    'sadaqa',
  ];
  const prayerKeys: PrayerKey[] = ['bomdod', 'peshin', 'asr', 'shom', 'xufton'];

  let dailyPoints = 0;
  let completedCount = 0;
  let prayersCompletedCount = 0;

  for (const key of keys) {
    if (log[key]) {
      dailyPoints += ACTION_POINTS[key];
      completedCount += 1;
    }
  }

  for (const pk of prayerKeys) {
    if (log[pk]) {
      prayersCompletedCount += 1;
    }
  }

  return {
    dailyPoints: Math.min(MAX_DAILY_POINTS, dailyPoints),
    completedCount: Math.min(MAX_DAILY_ITEMS, completedCount),
    prayersCompletedCount,
  };
}

export function getMotivationRank(totalPoints: number): {
  title: string;
  nextTitle: string | null;
  nextThreshold: number | null;
  progressPct: number;
} {
  if (totalPoints >= 1500) {
    return {
      title: 'Oila peshqadami',
      nextTitle: null,
      nextThreshold: null,
      progressPct: 100,
    };
  }
  if (totalPoints >= 500) {
    return {
      title: 'Namuna',
      nextTitle: 'Oila peshqadami',
      nextThreshold: 1500,
      progressPct: Math.min(100, Math.round(((totalPoints - 500) / 1000) * 100)),
    };
  }
  if (totalPoints >= 150) {
    return {
      title: "G'ayratli a'zo",
      nextTitle: 'Namuna',
      nextThreshold: 500,
      progressPct: Math.min(100, Math.round(((totalPoints - 150) / 350) * 100)),
    };
  }
  return {
    title: 'Boshlovchi',
    nextTitle: "G'ayratli a'zo",
    nextThreshold: 150,
    progressPct: Math.min(100, Math.round((totalPoints / 150) * 100)),
  };
}
