import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowRight,
  Award,
  Bell,
  Clock,
  Home,
  LogIn,
  LogOut,
  MapPin,
  Megaphone,
  Send,
  Trophy,
  User as UserIcon,
  X,
} from 'lucide-react';
import { CabinetView } from './components/CabinetView';
import { InstallAppAction, OfflineIndicator } from './components/InstallAppSection';
import { LeaderboardView } from './components/LeaderboardView';
import { usePrayerNotifications } from './hooks/usePrayerNotifications';
import {
  db,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  adminDeleteMember,
  adminUpdateSiteConfig,
  clearLocalMemberId,
  fetchDailyLogsForMember,
  getLocalAdminSecret,
  getLocalMemberId,
  recordDailyTakrorOutcome,
  registerMemberWithNameOnly,
  setLocalMemberId,
  toggleDailyAction,
  updateMemberSettings,
  updateMemorizedPora,
} from './lib/memberService';
import {
  calculatePrayerSchedule,
  FAMILY_GROUP_ID,
  UZBEKISTAN_CITIES,
} from './lib/prayers';
import type {
  ActionKey,
  DailyPrayerLog,
  FamilyRole,
  MadhabType,
  MemberProfile,
  SiteConfig,
} from './types';

type ActiveTab = 'home' | 'prayers' | 'cabinet' | 'leaderboard';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [memberId, setMemberId] = useState<string | null>(() =>
    getLocalMemberId()
  );
  const [memberProfile, setMemberProfile] = useState<MemberProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState<boolean>(() =>
    Boolean(getLocalMemberId())
  );
  const [dailyLogs, setDailyLogs] = useState<Record<string, DailyPrayerLog>>({});
  const [leaderboardMembers, setLeaderboardMembers] = useState<MemberProfile[]>(
    []
  );
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [siteConfig, setSiteConfig] = useState<SiteConfig | null>(null);
  const [removedNotice, setRemovedNotice] = useState<string | null>(null);

  const [fullNameInput, setFullNameInput] = useState('');
  const [guestCity, setGuestCity] = useState('Toshkent');
  const [guestMadhab, setGuestMadhab] = useState<MadhabType>('hanafi');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);
  const [now, setNow] = useState(() => new Date());

  // Live 1-second clock for prayer countdowns
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Subscribe to site-wide admin config (announcement & default city)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'system', 'adminConfig'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as SiteConfig;
          setSiteConfig(data);
          setGuestCity((prev) => (prev === 'Toshkent' && data.defaultCity ? data.defaultCity : prev));
        } else {
          setSiteConfig(null);
        }
      },
      () => {
        // Ignore read error when config not initialized yet
      }
    );
    return unsub;
  }, []);

  // Subscribe to current member profile in real-time (handles admin deletion immediately)
  useEffect(() => {
    if (!memberId) {
      setMemberProfile(null);
      setDailyLogs({});
      setProfileLoading(false);
      return;
    }

    let cancelled = false;
    setProfileLoading(true);

    fetchDailyLogsForMember(memberId)
      .then((logs) => {
        if (!cancelled) setDailyLogs(logs);
      })
      .catch(() => {
        if (!cancelled) setDailyLogs({});
      });

    const unsub = onSnapshot(
      doc(db, 'members', memberId),
      (snap) => {
        if (cancelled) return;
        if (!snap.exists()) {
          clearLocalMemberId();
          setMemberId(null);
          setMemberProfile(null);
          setDailyLogs({});
          setRemovedNotice("Sizning profilingiz admin tomonidan o'chirildi.");
        } else {
          const data = snap.data() as MemberProfile;
          if (data.familyGroup !== FAMILY_GROUP_ID) {
            clearLocalMemberId();
            setMemberId(null);
            setMemberProfile(null);
            setDailyLogs({});
            setRemovedNotice("Sizning profilingiz admin tomonidan o'chirildi.");
          } else {
            setMemberProfile(data);
          }
        }
        setProfileLoading(false);
      },
      () => {
        if (!cancelled) setProfileLoading(false);
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  }, [memberId]);

  // Real-time family leaderboard listener
  useEffect(() => {
    setLeaderboardLoading(true);
    const path = 'members';
    const q = query(
      collection(db, path),
      where('familyGroup', '==', FAMILY_GROUP_ID),
      orderBy('totalPoints', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: MemberProfile[] = [];
        snapshot.forEach((docSnap) => {
          list.push(docSnap.data() as MemberProfile);
        });
        setLeaderboardMembers(list);
        setLeaderboardLoading(false);
      },
      (error) => {
        setLeaderboardLoading(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, []);

  const activeCity = memberProfile?.city ?? guestCity;
  const activeMadhab = memberProfile?.madhab ?? guestMadhab;

  const schedule = useMemo(
    () => calculatePrayerSchedule(activeCity, activeMadhab, now),
    [activeCity, activeMadhab, now]
  );

  const notificationsEnabled = memberProfile?.notificationsEnabled ?? true;
  const {
    permission: notificationPermission,
    supported: notificationsSupported,
    activeAlert,
    requestPermission,
    sendTestNotification,
    dismissAlert,
  } = usePrayerNotifications(schedule.entries, notificationsEnabled, soundEnabled);

  const myRankPosition = useMemo(() => {
    if (!memberProfile || leaderboardMembers.length === 0) return null;
    const idx = leaderboardMembers.findIndex((m) => m.uid === memberProfile.uid);
    return idx >= 0 ? idx + 1 : null;
  }, [leaderboardMembers, memberProfile]);

  const isAdmin = Boolean(
    memberProfile && memberProfile.role === 'admin' && getLocalAdminSecret()
  );

  const handleNameRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegisterError(null);
    setRemovedNotice(null);

    const trimmed = fullNameInput.trim().replace(/\s+/g, ' ');
    if (trimmed.length < 2) {
      setRegisterError("Iltimos, ism sharifingizni kamida 2 ta harf bilan kiriting.");
      return;
    }

    setRegistering(true);
    try {
      if (notificationsSupported && notificationPermission === 'default') {
        void requestPermission().catch(() => undefined);
      }
      const created = await registerMemberWithNameOnly({
        displayName: trimmed,
        city: siteConfig?.defaultCity ?? guestCity,
      });
      setMemberId(created.uid);
      setMemberProfile(created);
      setDailyLogs({});
      setFullNameInput('');
    } catch (err) {
      setRegisterError(
        err instanceof Error
          ? err.message
          : "Saqlashda xatolik yuz berdi. Qaytadan urinib ko'ring."
      );
    } finally {
      setRegistering(false);
    }
  };

  const handleQuickRoleEnter = async (role: 'Ona' | 'Ota') => {
    setRegisterError(null);
    setRemovedNotice(null);
    setRegistering(true);
    try {
      if (notificationsSupported && notificationPermission === 'default') {
        void requestPermission().catch(() => undefined);
      }
      const existingMember = leaderboardMembers.find(
        (m) =>
          m.familyGroup === FAMILY_GROUP_ID &&
          m.displayName === role &&
          m.familyRole === role
      );
      if (existingMember) {
        setLocalMemberId(existingMember.uid);
        setMemberId(existingMember.uid);
        setMemberProfile(existingMember);
        setActiveTab('cabinet');
        return;
      }

      const created = await registerMemberWithNameOnly({
        displayName: role,
        familyRole: role,
        city: siteConfig?.defaultCity ?? guestCity,
      });
      setMemberId(created.uid);
      setMemberProfile(created);
      setDailyLogs({});
      setActiveTab('cabinet');
    } catch (err) {
      setRegisterError(
        err instanceof Error
          ? err.message
          : "Kirishda xatolik yuz berdi. Qaytadan urinib ko'ring."
      );
      setActiveTab('cabinet');
    } finally {
      setRegistering(false);
    }
  };

  const handleSignOut = async () => {
    clearLocalMemberId();
    setMemberId(null);
    setMemberProfile(null);
    setDailyLogs({});
    setActiveTab('home');
  };

  const handleUpdateProfile = async (values: {
    displayName: string;
    familyRole: FamilyRole;
    city: string;
    madhab: MadhabType;
    notificationsEnabled: boolean;
  }) => {
    if (!memberProfile) return;
    await updateMemberSettings(memberProfile.uid, values);
    setMemberProfile({
      ...memberProfile,
      ...values,
    });
  };

  const handleToggleAction = async (dateKey: string, actionKey: ActionKey) => {
    if (!memberProfile) return;
    const result = await toggleDailyAction({
      member: memberProfile,
      currentLog: dailyLogs[dateKey],
      dateKey,
      actionKey,
    });
    setDailyLogs((prev) => ({
      ...prev,
      [dateKey]: result.updatedLog,
    }));
    setMemberProfile((prev) =>
      prev ? { ...prev, ...result.updatedMemberFields } : prev
    );
  };

  const handleUpdateMemorizedPora = async (poraCount: number): Promise<number> => {
    if (!memberProfile) return 0;
    const saved = await updateMemorizedPora(memberProfile.uid, poraCount);
    setMemberProfile((prev) =>
      prev ? { ...prev, memorizedPora: saved } : prev
    );
    return saved;
  };

  const handleRecordTakrorOutcome = async (
    dateKey: string,
    status: 'done' | 'missed',
    missedReason?: string
  ) => {
    if (!memberProfile) return;
    const result = await recordDailyTakrorOutcome({
      member: memberProfile,
      currentLog: dailyLogs[dateKey],
      dateKey,
      status,
      missedReason,
    });
    setDailyLogs((prev) => ({
      ...prev,
      [dateKey]: result.updatedLog,
    }));
    setMemberProfile((prev) =>
      prev ? { ...prev, ...result.updatedMemberFields } : prev
    );
  };

  const handleSaveSiteConfig = async (values: {
    announcement: string;
    defaultCity: string;
  }) => {
    await adminUpdateSiteConfig(values);
  };

  const handleDeleteMember = async (targetUid: string) => {
    await adminDeleteMember(targetUid);
  };

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-slate-900 pb-24 md:pb-12 flex flex-col">
      {/* 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="text-lg font-bold tracking-tight text-[#043931] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Yusufning Oilasi
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'home'
                  ? 'text-[#043931] font-semibold underline underline-offset-8 decoration-2'
                  : 'hover:text-slate-900'
              }`}
            >
              Asosiy
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('prayers')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'prayers'
                  ? 'text-[#043931] font-semibold underline underline-offset-8 decoration-2'
                  : 'hover:text-slate-900'
              }`}
            >
              Namozlar
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('cabinet')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'cabinet'
                  ? 'text-[#043931] font-semibold underline underline-offset-8 decoration-2'
                  : 'hover:text-slate-900'
              }`}
            >
              Kabinet
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('leaderboard')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'leaderboard'
                  ? 'text-[#043931] font-semibold underline underline-offset-8 decoration-2'
                  : 'hover:text-slate-900'
              }`}
            >
              Reyting
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            {memberProfile ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs sm:text-sm font-semibold hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Chiqish</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('cabinet')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#043931] text-white text-xs sm:text-sm font-semibold hover:bg-[#064e43] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
              >
                <LogIn className="w-4 h-4" />
                Kirish
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Admin Announcement Banner (if set by Admin) */}
      {siteConfig?.announcement && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="bg-amber-50 border border-amber-200 text-amber-950 rounded-2xl px-4 py-3 flex items-center gap-3 text-sm">
            <Megaphone className="w-4 h-4 text-amber-700 shrink-0" />
            <p className="font-medium">{siteConfig.announcement}</p>
          </div>
        </div>
      )}

      {/* Notice if user was removed by Admin */}
      {removedNotice && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-900 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-sm"
          >
            <p className="font-medium">{removedNotice}</p>
            <button
              type="button"
              onClick={() => setRemovedNotice(null)}
              className="p-1 text-red-700 hover:text-red-900 cursor-pointer"
              aria-label="Yopish"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Live Prayer Time Alert Banner */}
      {activeAlert && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div
            role="status"
            className="bg-[#043931] text-white rounded-2xl p-4 sm:px-6 flex items-center justify-between gap-4 border border-[#065246]"
          >
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#E6C567]/20 text-[#E6C567] flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold">{activeAlert.title}</p>
                <p className="text-xs text-emerald-100/90 mt-0.5">
                  {activeAlert.body}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissAlert}
              aria-label="Xabarni yopish"
              className="p-2 rounded-lg text-emerald-100 hover:bg-white/10 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        {activeTab === 'home' && (
          <div className="space-y-10">
            {/* Hero 2-Column Split */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
                <div>
                  <p className="text-xs font-semibold text-[#043931] tracking-wide">
                    Oilaviy ibodat va kundalik amallar markazi
                  </p>
                  <h1 className="text-3xl sm:text-5xl font-bold text-slate-900 tracking-tight leading-[1.12] mt-2 text-balance">
                    Yusufning Oilasi — birgalikda namoz va xayrli amallar sari
                  </h1>
                  <p className="text-base text-slate-600 mt-4 max-w-2xl leading-relaxed">
                    Ilovani telefoningiz yoki noutbukingizga o'rnating, faqat ism sharifingizni kiritib shaxsiy kabinetga kiring, namoz vaqti kirganda eslatma oling va oilaviy reyting jadvalida peshqadam bo'ling.
                  </p>
                </div>

                {/* Primary Entry Install Card (hides after user installs) */}
                <InstallAppAction variant="hero" />

                {/* Secondary Action Row */}
                <div className="space-y-3">
                  {!memberProfile && (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={registering}
                        onClick={() => handleQuickRoleEnter('Ona')}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#043931] text-white text-sm font-semibold hover:bg-[#064e43] active:scale-[0.98] transition-all cursor-pointer min-h-[48px] min-w-[112px] whitespace-nowrap disabled:opacity-60"
                      >
                        Ona
                      </button>
                      <button
                        type="button"
                        disabled={registering}
                        onClick={() => handleQuickRoleEnter('Ota')}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#043931] text-white text-sm font-semibold hover:bg-[#064e43] active:scale-[0.98] transition-all cursor-pointer min-h-[48px] min-w-[112px] whitespace-nowrap disabled:opacity-60"
                      >
                        Ota
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('cabinet')}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer min-h-[48px]"
                    >
                      {memberProfile
                        ? "Shaxsiy kabinetga o'tish"
                        : "Ism sharif bilan kirish"}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('leaderboard')}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer min-h-[48px]"
                    >
                      <Trophy className="w-4 h-4 text-[#B8860B]" />
                      Reyting jadvali
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column Hero Visual with CSS Fallback */}
              <div className="lg:col-span-5">
                <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] rounded-3xl overflow-hidden border border-slate-200 bg-gradient-to-br from-[#043931] via-[#064e43] to-[#0a2e28]">
                  <img
                    src="/src/assets/images/hero_yusuf_mosque_1796922160972.jpg"
                    alt="Yusufning Oilasi zamonaviy masjid hovlisi"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                    <p className="text-xs font-medium text-emerald-200">
                      {schedule.city.name} · Hozirgi vaqt
                    </p>
                    <div className="flex items-end justify-between gap-4 mt-1">
                      <div>
                        <p className="text-lg font-bold">
                          Keyingi: {schedule.nextPrayer?.label}
                        </p>
                        <p className="font-mono tabular-nums text-sm text-emerald-100">
                          Vaqti: {schedule.nextPrayer?.timeFormatted}
                        </p>
                      </div>
                      <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#E6C567]">
                        {schedule.countdownText}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Full-Width 6-Slot Prayer Times Strip Below Hero */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Bugungi namoz vaqtlari ({schedule.city.name})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Quyosh chiqishi {schedule.sunrise} · Har bir o'qilgan namoz +20 ball beradi
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  <select
                    aria-label="Shaharni tanlang"
                    value={activeCity}
                    onChange={(e) => setGuestCity(e.target.value)}
                    disabled={!!memberProfile}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 min-h-[40px]"
                  >
                    {UZBEKISTAN_CITIES.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {schedule.entries.map((p) => {
                  const isNext = schedule.nextPrayer?.key === p.key;
                  return (
                    <div
                      key={p.key}
                      className={`rounded-xl p-4 border ${
                        isNext
                          ? 'bg-[#043931] border-[#043931] text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    >
                      <p
                        className={`text-xs font-medium ${
                          isNext ? 'text-emerald-100/80' : 'text-slate-500'
                        }`}
                      >
                        {p.label}
                      </p>
                      <p className="font-mono tabular-nums text-xl font-bold mt-1">
                        {p.timeFormatted}
                      </p>
                    </div>
                  );
                })}
                <div className="rounded-xl p-4 border bg-slate-50 border-slate-200 text-slate-900">
                  <p className="text-xs font-medium text-slate-500">Quyosh</p>
                  <p className="font-mono tabular-nums text-xl font-bold mt-1">
                    {schedule.sunrise}
                  </p>
                </div>
              </div>
            </section>

            {/* 3-Step Workflow Overview */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <p className="font-mono tabular-nums text-xs font-semibold text-[#043931]">
                  01
                </p>
                <h3 className="text-base font-bold text-slate-900 mt-2">
                  Ilovani o'rnating va ismingizni yozing
                </h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Saytdagi yuklash tugmasi orqali ilovani telefoningizga yoki noutbukingizga o'rnatib, faqat ism sharifingiz bilan kiring.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <p className="font-mono tabular-nums text-xs font-semibold text-[#043931]">
                  02
                </p>
                <h3 className="text-base font-bold text-slate-900 mt-2">
                  Namoz vaqti xabarlarini oling
                </h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Har namoz vaqti kirganda avtomatik eslatma yuboriladi. Shaxsiy kabinetda 5 vaqt namoz va xayrli amallarni belgilang.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <p className="font-mono tabular-nums text-xs font-semibold text-[#043931]">
                  03
                </p>
                <h3 className="text-base font-bold text-slate-900 mt-2">
                  Ball to'plang va o'rinlarga chiqing
                </h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Har bir kunlik amal hisoblanadi va barcha a'zolarning natijalari umumiy oilaviy reyting jadvalida ko'rsatiladi.
                </p>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'prayers' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Mahalliy vaqt hisobi · {schedule.city.name}
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                  Namoz vaqtlari va bildirishnomalar
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="Shaharni tanlang"
                  value={activeCity}
                  onChange={(e) => setGuestCity(e.target.value)}
                  disabled={!!memberProfile}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 min-h-[44px]"
                >
                  {UZBEKISTAN_CITIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {!memberProfile && (
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setGuestMadhab('hanafi')}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                        guestMadhab === 'hanafi'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      Hanafiy
                    </button>
                    <button
                      type="button"
                      onClick={() => setGuestMadhab('shafi')}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                        guestMadhab === 'shafi'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      Shofe'iy
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 bg-[#043931] text-white rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between text-emerald-100/80 text-xs font-medium">
                  <span>Navbatdagi namoz</span>
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold">
                    {schedule.nextPrayer?.label} ·{' '}
                    {schedule.nextPrayer?.timeFormatted}
                  </h2>
                  <p className="font-mono tabular-nums text-4xl font-bold text-[#E6C567] mt-2">
                    {schedule.countdownText}
                  </p>
                </div>
                <div className="pt-4 border-t border-white/15 space-y-3">
                  <p className="text-xs text-emerald-100/85">
                    Har namoz vaqti kirganda avtomatik xabar olish uchun bildirishnomalarni faollashtiring:
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    {notificationsSupported && notificationPermission !== 'granted' && (
                      <button
                        type="button"
                        onClick={requestPermission}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#043931] text-xs font-bold hover:bg-emerald-50 transition-colors cursor-pointer min-h-[44px]"
                      >
                        <Bell className="w-4 h-4" />
                        Bildirishnomani yoqish
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={sendTestNotification}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 text-white text-xs font-semibold hover:bg-white/25 transition-colors cursor-pointer min-h-[44px]"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Sinov xabari yuborish
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900">
                    To'liq kundalik jadval
                  </h3>
                  <span className="text-xs text-slate-500">
                    Quyosh chiqishi: {schedule.sunrise}
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  {schedule.entries.map((entry) => {
                    const isCurrent = schedule.currentPrayerKey === entry.key;
                    const isNext = schedule.nextPrayer?.key === entry.key;
                    return (
                      <div
                        key={entry.key}
                        className={`px-5 py-4 flex items-center justify-between ${
                          isNext ? 'bg-emerald-50/70' : ''
                        }`}
                      >
                        <div>
                          <p className="text-base font-bold text-slate-900">
                            {entry.label}{' '}
                            <span className="text-xs font-normal text-slate-400">
                              · {entry.arabicLabel}
                            </span>
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {isNext
                              ? 'Keyingi namoz'
                              : isCurrent
                                ? 'Joriy vaqt'
                                : 'Kundalik farz'}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono tabular-nums text-lg font-bold text-slate-900">
                            {entry.timeFormatted}
                          </p>
                          <p className="text-xs text-[#043931] font-mono tabular-nums">
                            +{entry.points} ball
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'cabinet' && (
          <div>
            {profileLoading ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-lg mx-auto">
                <div className="w-10 h-10 border-2 border-[#043931] border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-sm text-slate-600 mt-4">
                  Shaxsiy kabinet yuklanmoqda...
                </p>
              </div>
            ) : !memberProfile ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-md mx-auto">
                <div className="text-center mb-6">
                  <img
                    src="/pwa-192x192.png"
                    alt="Yusufning Oilasi"
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-2xl mx-auto mb-4 border border-slate-200 bg-[#043931]"
                  />
                  <h1 className="text-2xl font-bold text-slate-900">
                    Shaxsiy kabinetga kirish
                  </h1>
                  <p className="text-sm text-slate-600 mt-1.5">
                    {!siteConfig
                      ? "Saytga birinchi bo'lib kirganingiz uchun sizga Admin boshqaruv huquqi beriladi."
                      : "Ona yoki Ota tugmasini bosing yoxud ism sharifingizni kiriting."}
                  </p>
                </div>

                {registerError && (
                  <div
                    role="alert"
                    className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
                  >
                    {registerError}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 mb-6">
                  <button
                    type="button"
                    disabled={registering}
                    onClick={() => handleQuickRoleEnter('Ona')}
                    className="inline-flex items-center justify-center px-4 py-3.5 rounded-xl bg-[#043931] text-white text-base font-bold hover:bg-[#064e43] active:scale-[0.98] transition-all cursor-pointer min-h-[52px] whitespace-nowrap disabled:opacity-60"
                  >
                    Ona
                  </button>
                  <button
                    type="button"
                    disabled={registering}
                    onClick={() => handleQuickRoleEnter('Ota')}
                    className="inline-flex items-center justify-center px-4 py-3.5 rounded-xl bg-[#043931] text-white text-base font-bold hover:bg-[#064e43] active:scale-[0.98] transition-all cursor-pointer min-h-[52px] whitespace-nowrap disabled:opacity-60"
                  >
                    Ota
                  </button>
                </div>

                <div className="relative flex items-center gap-3 mb-5">
                  <div className="flex-1 h-px bg-slate-200" />
                  <span className="text-xs text-slate-500 whitespace-nowrap">
                    yoki ism sharif bilan kirish
                  </span>
                  <div className="flex-1 h-px bg-slate-200" />
                </div>

                <form onSubmit={handleNameRegister}>
                  <div>
                    <label
                      htmlFor="quick-full-name"
                      className="block text-sm font-medium text-slate-800 mb-1.5"
                    >
                      Ism sharifingiz
                    </label>
                    <input
                      id="quick-full-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      value={fullNameInput}
                      onChange={(e) => setFullNameInput(e.target.value)}
                      placeholder="Masalan: Yusufbek Karimov"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#043931]/25 focus:border-[#043931] min-h-[48px]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={registering}
                    className="mt-4 w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 active:scale-[0.98] transition-all cursor-pointer min-h-[48px] disabled:opacity-60"
                  >
                    <ArrowRight className="w-4 h-4" />
                    {registering ? 'Kirilmoqda...' : 'Kabinetga kirish'}
                  </button>
                </form>
              </div>
            ) : (
              <CabinetView
                member={memberProfile}
                dailyLogs={dailyLogs}
                now={now}
                myRankPosition={myRankPosition}
                totalMembersCount={leaderboardMembers.length}
                isAdmin={isAdmin}
                allMembers={leaderboardMembers}
                siteConfig={siteConfig}
                notificationPermission={notificationPermission}
                notificationsSupported={notificationsSupported}
                soundEnabled={soundEnabled}
                onToggleSound={() => setSoundEnabled((prev) => !prev)}
                onRequestNotificationPermission={requestPermission}
                onSendTestNotification={sendTestNotification}
                onToggleAction={handleToggleAction}
                onRecordTakrorOutcome={handleRecordTakrorOutcome}
                onUpdateMemorizedPora={handleUpdateMemorizedPora}
                onUpdateProfile={handleUpdateProfile}
                onSaveSiteConfig={handleSaveSiteConfig}
                onDeleteMember={handleDeleteMember}
                onSignOut={handleSignOut}
              />
            )}
          </div>
        )}

        {activeTab === 'leaderboard' && (
          <LeaderboardView
            members={leaderboardMembers}
            loading={leaderboardLoading}
            currentUid={memberProfile?.uid ?? null}
            isAdmin={isAdmin}
            onDeleteMember={handleDeleteMember}
            onSignInRequest={() => setActiveTab('cabinet')}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Compact <= 15% mobile height) */}
      <nav
        aria-label="Mobil navigatsiya"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={`flex flex-col items-center justify-center h-full text-[11px] font-medium cursor-pointer ${
              activeTab === 'home' ? 'text-[#043931] font-bold' : 'text-slate-500'
            }`}
          >
            <Home className="w-5 h-5 mb-0.5" />
            Asosiy
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('prayers')}
            className={`flex flex-col items-center justify-center h-full text-[11px] font-medium cursor-pointer ${
              activeTab === 'prayers' ? 'text-[#043931] font-bold' : 'text-slate-500'
            }`}
          >
            <Clock className="w-5 h-5 mb-0.5" />
            Namozlar
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('cabinet')}
            className={`flex flex-col items-center justify-center h-full text-[11px] font-medium cursor-pointer ${
              activeTab === 'cabinet' ? 'text-[#043931] font-bold' : 'text-slate-500'
            }`}
          >
            <UserIcon className="w-5 h-5 mb-0.5" />
            Kabinet
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('leaderboard')}
            className={`flex flex-col items-center justify-center h-full text-[11px] font-medium cursor-pointer ${
              activeTab === 'leaderboard'
                ? 'text-[#043931] font-bold'
                : 'text-slate-500'
            }`}
          >
            <Award className="w-5 h-5 mb-0.5" />
            Reyting
          </button>
        </div>
      </nav>

      {/* Quiet Footer */}
      <footer className="hidden md:block border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex items-center justify-between text-xs text-slate-500">
          <span>Yusufning Oilasi · Kunlik namozlar va oilaviy reyting</span>
          <InstallAppAction variant="compact" />
        </div>
      </footer>

      <OfflineIndicator />
    </div>
  );
}
