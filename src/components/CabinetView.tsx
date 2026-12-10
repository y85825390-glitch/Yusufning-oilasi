import React, { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BellOff,
  BookOpen,
  Check,
  Clock,
  Flame,
  LogOut,
  Send,
  Settings,
  Shield,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  calculatePrayerSchedule,
  calculateQuranTakrorPlan,
  createEmptyDailyLog,
  DEED_ITEMS,
  getLast7Days,
  getMotivationRank,
  getTodayDateKey,
  MAX_DAILY_POINTS,
  TAKROR_POINTS,
} from '../lib/prayers';
import type {
  ActionKey,
  DailyPrayerLog,
  FamilyRole,
  MadhabType,
  MemberProfile,
  SiteConfig,
} from '../types';
import { AdminPanelView } from './AdminPanelView';
import { ProfileSetupForm } from './ProfileSetupForm';

interface CabinetViewProps {
  member: MemberProfile;
  dailyLogs: Record<string, DailyPrayerLog>;
  now: Date;
  myRankPosition: number | null;
  totalMembersCount: number;
  isAdmin: boolean;
  allMembers: MemberProfile[];
  siteConfig: SiteConfig | null;
  notificationPermission: NotificationPermission;
  notificationsSupported: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onRequestNotificationPermission: () => Promise<NotificationPermission>;
  onSendTestNotification: () => Promise<void>;
  onToggleAction: (dateKey: string, actionKey: ActionKey) => Promise<void>;
  onRecordTakrorOutcome: (
    dateKey: string,
    status: 'done' | 'missed',
    missedReason?: string
  ) => Promise<void>;
  onUpdateMemorizedPora: (poraCount: number) => Promise<number>;
  onUpdateProfile: (values: {
    displayName: string;
    familyRole: FamilyRole;
    city: string;
    madhab: MadhabType;
    notificationsEnabled: boolean;
  }) => Promise<void>;
  onSaveSiteConfig: (values: {
    announcement: string;
    defaultCity: string;
  }) => Promise<void>;
  onDeleteMember: (targetUid: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const CabinetView: React.FC<CabinetViewProps> = ({
  member,
  dailyLogs,
  now,
  myRankPosition,
  totalMembersCount,
  isAdmin,
  allMembers,
  siteConfig,
  notificationPermission,
  notificationsSupported,
  soundEnabled,
  onToggleSound,
  onRequestNotificationPermission,
  onSendTestNotification,
  onToggleAction,
  onRecordTakrorOutcome,
  onUpdateMemorizedPora,
  onUpdateProfile,
  onSaveSiteConfig,
  onDeleteMember,
  onSignOut,
}) => {
  const todayKey = getTodayDateKey(now);
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [cabinetMode, setCabinetMode] = useState<'tasks' | 'settings' | 'admin'>(
    'tasks'
  );
  const [showTakrorModal, setShowTakrorModal] = useState(false);
  const [poraInput, setPoraInput] = useState<number>(() =>
    typeof member.memorizedPora === 'number' && member.memorizedPora >= 0
      ? member.memorizedPora
      : 4
  );
  const [savingPora, setSavingPora] = useState(false);
  const [showMissedReasonModal, setShowMissedReasonModal] = useState(false);
  const [missedReasonInput, setMissedReasonInput] = useState('');
  const [missedReasonError, setMissedReasonError] = useState<string | null>(null);
  const [savingTakrorOutcome, setSavingTakrorOutcome] = useState(false);
  const [pendingAction, setPendingAction] = useState<ActionKey | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const hasAskedMemorized =
    typeof member.memorizedPora === 'number' && member.memorizedPora >= 0;
  const memorizedPoraValue = hasAskedMemorized ? member.memorizedPora! : 0;
  const takrorPlan = useMemo(
    () => calculateQuranTakrorPlan(memorizedPoraValue),
    [memorizedPoraValue]
  );
  const previewTakrorPlan = useMemo(
    () => calculateQuranTakrorPlan(poraInput),
    [poraInput]
  );
  const maxDailyPointsForMember = takrorPlan.required ? MAX_DAILY_POINTS : 150;
  const maxDailyItemsForMember = takrorPlan.required ? 10 : 9;

  const days7 = useMemo(() => getLast7Days(now), [todayKey]);

  const schedule = useMemo(
    () => calculatePrayerSchedule(member.city, member.madhab, now),
    [member.city, member.madhab, now]
  );

  const activeLog =
    dailyLogs[selectedDateKey] ?? createEmptyDailyLog(member.uid, selectedDateKey);

  const isTakrorDone =
    Boolean(activeLog.takror) || activeLog.takrorStatus === 'done';
  const isTakrorMissed =
    !isTakrorDone && activeLog.takrorStatus === 'missed';
  const savedMissedReason = activeLog.takrorMissedReason ?? '';

  const rankInfo = useMemo(
    () => getMotivationRank(member.totalPoints),
    [member.totalPoints]
  );

  const handleToggle = async (actionKey: ActionKey) => {
    setActionError(null);
    setPendingAction(actionKey);
    try {
      await onToggleAction(selectedDateKey, actionKey);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Amalni saqlashda xatolik yuz berdi."
      );
    } finally {
      setPendingAction(null);
    }
  };

  const handleMarkTakrorDone = async () => {
    setActionError(null);
    setSavingTakrorOutcome(true);
    try {
      await onRecordTakrorOutcome(selectedDateKey, 'done');
      setSavedToast("Kunlik Qur'on takrori bajarilgan deb belgilandi (+15 ball).");
      window.setTimeout(() => setSavedToast(null), 3500);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Takrorni saqlashda xatolik yuz berdi."
      );
    } finally {
      setSavingTakrorOutcome(false);
    }
  };

  const openMissedReasonDialog = () => {
    setMissedReasonInput(savedMissedReason);
    setMissedReasonError(null);
    setShowMissedReasonModal(true);
  };

  const handleSaveMissedReason = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = missedReasonInput.trim().replace(/\s+/g, ' ');
    if (cleaned.length < 3) {
      setMissedReasonError(
        "Iltimos, takror qilmaganingiz sababini kamida 3 ta harf bilan yozing."
      );
      return;
    }

    setMissedReasonError(null);
    setSavingTakrorOutcome(true);
    try {
      await onRecordTakrorOutcome(selectedDateKey, 'missed', cleaned);
      setShowMissedReasonModal(false);
      setSavedToast("Takror qilinmagani sababi saqlandi.");
      window.setTimeout(() => setSavedToast(null), 3500);
    } catch (err) {
      setMissedReasonError(
        err instanceof Error
          ? err.message
          : "Sababni saqlashda xatolik yuz berdi."
      );
    } finally {
      setSavingTakrorOutcome(false);
    }
  };

  const handleEnableNotifications = async () => {
    const result = await onRequestNotificationPermission();
    if (result === 'granted') {
      await onUpdateProfile({
        displayName: member.displayName,
        familyRole: member.familyRole,
        city: member.city,
        madhab: member.madhab,
        notificationsEnabled: true,
      });
      setSavedToast('Namoz vaqti bildirishnomalari yoqildi.');
      window.setTimeout(() => setSavedToast(null), 3000);
    }
  };

  const handleSaveSettings = async (values: {
    displayName: string;
    familyRole: FamilyRole;
    city: string;
    madhab: MadhabType;
    notificationsEnabled: boolean;
  }) => {
    await onUpdateProfile(values);
    setCabinetMode('tasks');
    setSavedToast("Shaxsiy ma'lumotlar yangilandi.");
    window.setTimeout(() => setSavedToast(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Top Header Strip of Personal Cabinet */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Shaxsiy kabinet · {isAdmin ? 'Admin · ' : ''}
            {member.familyRole} · {member.city}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            Assalomu alaykum, {member.displayName}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() =>
                setCabinetMode((prev) => (prev === 'admin' ? 'tasks' : 'admin'))
              }
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors cursor-pointer min-h-[44px] whitespace-nowrap shrink-0 ${
                cabinetMode === 'admin'
                  ? 'bg-[#043931] border-[#043931] text-white'
                  : 'border-[#043931]/30 bg-emerald-50/70 text-[#043931] hover:bg-emerald-100/70'
              }`}
            >
              <Shield className="w-4 h-4" />
              {cabinetMode === 'admin' ? 'Amallarga qaytish' : 'Admin paneli'}
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              setCabinetMode((prev) =>
                prev === 'settings' ? 'tasks' : 'settings'
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer min-h-[44px] whitespace-nowrap shrink-0"
          >
            <Settings className="w-4 h-4" />
            {cabinetMode === 'settings' ? 'Amallarga qaytish' : 'Sozlamalar'}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer min-h-[44px] whitespace-nowrap shrink-0"
          >
            <LogOut className="w-4 h-4" />
            Chiqish
          </button>
        </div>
      </div>

      {savedToast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 font-medium">
          {savedToast}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
        >
          {actionError}
        </div>
      )}

      {cabinetMode === 'admin' && isAdmin ? (
        <AdminPanelView
          currentAdminUid={member.uid}
          members={allMembers}
          siteConfig={siteConfig}
          onSaveSiteConfig={onSaveSiteConfig}
          onDeleteMember={onDeleteMember}
        />
      ) : cabinetMode === 'settings' ? (
        <ProfileSetupForm
          initialName={member.displayName}
          initialRole={member.familyRole}
          initialCity={member.city}
          initialMadhab={member.madhab}
          initialNotifications={member.notificationsEnabled}
          title="Profil va shahar sozlamalari"
          subtitle="Namoz vaqtlari tanlangan shahar bo'yicha avtomatik hisoblanadi."
          submitLabel="O'zgarishlarni saqlash"
          onSubmit={handleSaveSettings}
        />
      ) : (
        <>
          {/* 4-column Summary Metrics Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#043931] text-white rounded-2xl p-5">
              <div className="flex items-center justify-between text-emerald-100/80 text-xs font-medium">
                <span>Keyingi namoz</span>
                <Clock className="w-4 h-4" />
              </div>
              <p className="text-lg font-bold mt-2 truncate">
                {schedule.nextPrayer?.label ?? 'Bomdod'} ·{' '}
                {schedule.nextPrayer?.timeFormatted}
              </p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#E6C567] mt-1">
                {schedule.countdownText}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                <span>Tanlangan kun balli</span>
                <span className="font-mono tabular-nums">
                  {activeLog.completedCount}/{maxDailyItemsForMember} amal
                </span>
              </div>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2">
                {activeLog.dailyPoints} / {maxDailyPointsForMember}
              </p>
              <div className="w-full h-2 bg-slate-100 rounded-full mt-3 overflow-hidden">
                <div
                  className="h-full bg-[#043931] transition-all duration-200"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((activeLog.dailyPoints / maxDailyPointsForMember) * 100)
                    )}%`,
                  }}
                />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                <span>Oiladagi o'rningiz</span>
                <Award className="w-4 h-4 text-[#B8860B]" />
              </div>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2">
                {myRankPosition ? `${myRankPosition}-o'rin` : '—'}
              </p>
              <p className="text-xs text-slate-500 mt-2">
                {totalMembersCount} nafar a'zo ichida · Jami{' '}
                <span className="font-mono tabular-nums font-semibold text-slate-800">
                  {member.totalPoints}
                </span>{' '}
                ball
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                <span>Rag'bat darajasi</span>
                <Flame className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-lg font-bold text-slate-900 mt-2 truncate">
                {rankInfo.title}
              </p>
              <p className="text-xs text-slate-500 mt-2">
                {rankInfo.nextTitle
                  ? `Keyingi: ${rankInfo.nextTitle} (${rankInfo.nextThreshold} ball)`
                  : "Eng yuqori oilaviy daraja"}
              </p>
            </div>
          </div>

          {/* Prayer Notifications Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#043931]/10 text-[#043931] flex items-center justify-center shrink-0">
                {notificationPermission === 'granted' &&
                member.notificationsEnabled ? (
                  <Bell className="w-5 h-5" />
                ) : (
                  <BellOff className="w-5 h-5" />
                )}
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Namoz vaqti bildirishnomalari ({member.city})
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {!notificationsSupported
                    ? "Ushbu brauzer tizim bildirishnomalarini qo'llab-quvvatlamaydi, ilova ichida eslatma ko'rsatiladi."
                    : notificationPermission === 'granted'
                      ? 'Ruxsat berilgan — har namoz vaqti kirganda avtomatik xabar yuboriladi.'
                      : notificationPermission === 'denied'
                        ? "Brauzer sozlamalarida bildirishnomalar bloklangan. Ruxsat berib qo'ying."
                        : "Har namoz vaqti kirganda telefoningiz yoki noutbukingizga xabar kelishi uchun ruxsat bering."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onToggleSound}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer min-h-[44px] whitespace-nowrap"
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-[#043931]" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
                {soundEnabled ? 'Ovoz yoqilgan' : "Ovoz o'chirilgan"}
              </button>

              {notificationsSupported && notificationPermission !== 'granted' && (
                <button
                  type="button"
                  onClick={handleEnableNotifications}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#043931] text-white text-xs font-semibold hover:bg-[#064e43] transition-colors cursor-pointer min-h-[44px] whitespace-nowrap"
                >
                  <Bell className="w-4 h-4" />
                  Bildirishnomani yoqish
                </button>
              )}

              <button
                type="button"
                onClick={onSendTestNotification}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 text-slate-900 text-xs font-semibold hover:bg-slate-200 transition-colors cursor-pointer min-h-[44px] whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                Sinov xabari
              </button>
            </div>
          </div>

          {/* 7-Day Date Selector */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <h2 className="text-lg font-bold text-slate-900">
              Kunlik amallar va namoz vaqtlari
            </h2>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {days7.map((d) => {
                const isSelected = d.dateKey === selectedDateKey;
                const dayLog = dailyLogs[d.dateKey];
                return (
                  <button
                    key={d.dateKey}
                    type="button"
                    onClick={() => setSelectedDateKey(d.dateKey)}
                    className={`flex flex-col items-center justify-center min-w-[52px] py-2 px-2.5 rounded-xl border text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#043931] border-[#043931] text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-[11px] opacity-80">
                      {d.isToday ? 'Bugun' : d.dayShort}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-sm mt-0.5">
                      {d.dayNum}
                    </span>
                    <span
                      className={`font-mono tabular-nums text-[10px] mt-0.5 ${
                        isSelected ? 'text-[#E6C567]' : 'text-slate-500'
                      }`}
                    >
                      {dayLog ? `${dayLog.dailyPoints}b` : '0b'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Two-Column Daily Checklist: 5 Prayers + 4 Good Deeds */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 cols: 5 Obligatory Prayers */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Besh vaqt namoz jadvali
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {schedule.city.name} vaqti · Quyosh chiqishi {schedule.sunrise}
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums font-semibold text-[#043931]">
                  Har namoz +20 ball
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {schedule.entries.map((prayer) => {
                  const completed = activeLog[prayer.key];
                  const isCurrent =
                    selectedDateKey === todayKey &&
                    schedule.currentPrayerKey === prayer.key;
                  const hasPassed =
                    selectedDateKey !== todayKey ||
                    now.getTime() >= prayer.date.getTime();
                  const isSaving = pendingAction === prayer.key;

                  return (
                    <button
                      key={prayer.key}
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleToggle(prayer.key)}
                      className={`w-full px-5 py-4 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer min-h-[68px] ${
                        completed
                          ? 'bg-emerald-50/60 hover:bg-emerald-50'
                          : isCurrent
                            ? 'bg-amber-50/40 hover:bg-amber-50/70'
                            : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                            completed
                              ? 'bg-[#043931] border-[#043931] text-white'
                              : 'border-slate-300 bg-white text-transparent'
                          }`}
                        >
                          <Check className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-slate-900">
                              {prayer.label}
                            </span>
                            <span className="text-xs text-slate-400">
                              {prayer.arabicLabel}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {completed
                              ? 'Bajarildi — rahmat!'
                              : isCurrent
                                ? 'Hozirgi namoz vaqti'
                                : hasPassed
                                  ? 'Vaqti kirgan'
                                  : 'Vaqti kutilmoqda'}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-mono tabular-nums text-base font-semibold text-slate-900">
                          {prayer.timeFormatted}
                        </p>
                        <p
                          className={`font-mono tabular-nums text-xs mt-0.5 ${
                            completed ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                          }`}
                        >
                          {completed ? `+${prayer.points} ball` : `${prayer.points} ball`}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Right 5 cols: Extra Daily Good Deeds + Kunlik Qur'on Takrori */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Kundalik qo'shimcha amallar
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Rag'bat va savob ballarini ko'paytirish uchun
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums font-semibold text-[#B8860B]">
                  {takrorPlan.required ? '+65 ballgacha' : '+50 ballgacha'}
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {/* Kunlik Qur'on Takrori */}
                {!hasAskedMemorized ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPoraInput(4);
                      setShowTakrorModal(true);
                    }}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-amber-50/50 transition-colors cursor-pointer min-h-[68px]"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span className="mt-0.5 w-7 h-7 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">
                          Kunlik Qur'on takrori
                        </p>
                        <p className="text-xs text-amber-800 mt-0.5">
                          Belgilashdan oldin: Siz Qur'ondan qancha yod olgansiz?
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#043931] shrink-0">
                      Tanlash
                    </span>
                  </button>
                ) : !takrorPlan.required ? (
                  <div className="px-5 py-4 flex items-center justify-between gap-4 bg-slate-50/60 min-h-[68px]">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span className="mt-0.5 w-7 h-7 rounded-lg border border-slate-200 bg-white text-slate-400 flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-700">
                          Kunlik Qur'on takrori
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Siz hali yod olmagansiz — kunlik takror shart emas.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPoraInput(0);
                        setShowTakrorModal(true);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0 min-h-[36px]"
                    >
                      O'zgartirish
                    </button>
                  </div>
                ) : (
                  <div
                    className={`px-5 py-4 space-y-3 transition-colors ${
                      isTakrorDone
                        ? 'bg-emerald-50/60'
                        : isTakrorMissed
                          ? 'bg-amber-50/50'
                          : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <span
                          className={`mt-0.5 w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                            isTakrorDone
                              ? 'bg-[#043931] border-[#043931] text-white'
                              : isTakrorMissed
                                ? 'bg-amber-100 border-amber-300 text-amber-800'
                                : 'border-slate-300 bg-white text-slate-500'
                          }`}
                        >
                          {isTakrorDone ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            <BookOpen className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-slate-900">
                              Kunlik Qur'on takrori
                            </span>
                            <span className="text-xs font-mono tabular-nums text-[#043931] font-semibold">
                              · {takrorPlan.memorizedPora} pora
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 mt-0.5 font-medium">
                            Kunlik me'yor: {takrorPlan.minDailyPages}–{takrorPlan.maxDailyPages} bet takror
                          </p>
                          {isTakrorDone && (
                            <p className="text-xs text-emerald-700 font-medium mt-1">
                              Bajarildi — bugungi takror belgilandi
                            </p>
                          )}
                          {isTakrorMissed && (
                            <p className="text-xs text-amber-900 mt-1">
                              <span className="font-semibold">Qilinmadi · Sabab:</span>{' '}
                              {savedMissedReason}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setPoraInput(memorizedPoraValue);
                            setShowTakrorModal(true);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer min-h-[34px]"
                        >
                          O'zgartirish
                        </button>
                        <span
                          className={`font-mono tabular-nums text-xs font-semibold ${
                            isTakrorDone
                              ? 'text-emerald-700'
                              : isTakrorMissed
                                ? 'text-amber-800'
                                : 'text-slate-500'
                          }`}
                        >
                          {isTakrorMissed ? '0b' : `+${TAKROR_POINTS}b`}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pl-10">
                      <button
                        type="button"
                        disabled={savingTakrorOutcome}
                        onClick={handleMarkTakrorDone}
                        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer min-h-[40px] whitespace-nowrap disabled:opacity-60 ${
                          isTakrorDone
                            ? 'bg-[#043931] text-white'
                            : 'bg-emerald-50 border border-emerald-200 text-[#043931] hover:bg-emerald-100'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {isTakrorDone ? 'Qildim (belgilangan)' : 'Takror qildim'}
                      </button>

                      <button
                        type="button"
                        disabled={savingTakrorOutcome}
                        onClick={openMissedReasonDialog}
                        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer min-h-[40px] whitespace-nowrap disabled:opacity-60 ${
                          isTakrorMissed
                            ? 'bg-amber-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-amber-50 hover:border-amber-200 hover:text-amber-900'
                        }`}
                      >
                        {isTakrorMissed ? 'Sababni tahrirlash' : 'Qilmadim (sabab yozish)'}
                      </button>
                    </div>
                  </div>
                )}

                {DEED_ITEMS.map((deed) => {
                  const completed = activeLog[deed.key];
                  const isSaving = pendingAction === deed.key;

                  return (
                    <button
                      key={deed.key}
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleToggle(deed.key)}
                      className={`w-full px-5 py-4 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer min-h-[68px] ${
                        completed ? 'bg-emerald-50/60 hover:bg-emerald-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <span
                          className={`mt-0.5 w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                            completed
                              ? 'bg-[#043931] border-[#043931] text-white'
                              : 'border-slate-300 bg-white text-transparent'
                          }`}
                        >
                          <Check className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900">
                            {deed.label}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {deed.description}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`font-mono tabular-nums text-xs font-semibold shrink-0 ${
                          completed ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        +{deed.points}b
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </>
      )}

      {/* Memorized Quran Pora Question Modal */}
      {showTakrorModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="takror-modal-title"
        >
          <div className="w-full sm:max-w-md bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl p-6">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3
                  id="takror-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Siz Qur'ondan qancha yod olgansiz?
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Yod olgan miqdoringizga qarab kunlik qulay takror rejasi tuziladi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTakrorModal(false)}
                aria-label="Yopish"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {[0, 1, 2, 4, 10, 30].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setPoraInput(val)}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer min-h-[40px] ${
                      poraInput === val
                        ? 'bg-[#043931] border-[#043931] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {val === 0 ? 'Yod olmaganman' : `${val} pora`}
                  </button>
                ))}
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1.5">
                  <span>Yod olingan pora soni</span>
                  <span className="font-mono tabular-nums font-bold text-[#043931]">
                    {poraInput === 0 ? '0 pora (yod olmagan)' : `${poraInput} pora`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={poraInput}
                  onChange={(e) => setPoraInput(Number(e.target.value))}
                  className="w-full accent-[#043931] cursor-pointer"
                />
              </div>

              <div
                className={`p-4 rounded-xl border text-sm ${
                  previewTakrorPlan.required
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <p className="font-semibold">{previewTakrorPlan.summaryText}</p>
                {previewTakrorPlan.required && (
                  <p className="text-xs text-emerald-800 mt-1">
                    Jami {previewTakrorPlan.totalMemorizedPages} bet yod olingan · Kunlik imkoniyat hisobiga moslangan
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                disabled={savingPora}
                onClick={async () => {
                  setSavingPora(true);
                  setActionError(null);
                  try {
                    const saved = await onUpdateMemorizedPora(poraInput);
                    setShowTakrorModal(false);
                    setSavedToast(
                      saved > 0
                        ? `Kunlik reja saqlandi: kuniga ${previewTakrorPlan.minDailyPages}–${previewTakrorPlan.maxDailyPages} bet. Endi bugungi takror holatini belgilang.`
                        : "Saqlandi — sizga kunlik takror shart emas."
                    );
                    window.setTimeout(() => setSavedToast(null), 4500);
                  } catch (err) {
                    setActionError(
                      err instanceof Error
                        ? err.message
                        : "Ma'lumotni saqlashda xatolik yuz berdi."
                    );
                  } finally {
                    setSavingPora(false);
                  }
                }}
                className="flex-1 py-3 px-4 rounded-xl bg-[#043931] text-white text-sm font-semibold hover:bg-[#064e43] transition-colors cursor-pointer min-h-[44px] disabled:opacity-60"
              >
                {savingPora
                  ? 'Saqlanmoqda...'
                  : poraInput === 0
                    ? 'Saqlash (shart emas)'
                    : 'Rejani saqlash'}
              </button>
              <button
                type="button"
                onClick={() => setShowTakrorModal(false)}
                className="py-3 px-4 rounded-xl bg-slate-100 text-slate-800 text-sm font-medium hover:bg-slate-200 transition-colors cursor-pointer min-h-[44px]"
              >
                Bekor qilish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Reason Modal when Daily Takror is Missed */}
      {showMissedReasonModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="missed-takror-title"
        >
          <form
            onSubmit={handleSaveMissedReason}
            className="w-full sm:max-w-md bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl p-6"
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3
                  id="missed-takror-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Nega bugungi takrorni qila olmadingiz?
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Kunlik me'yoringiz: {takrorPlan.minDailyPages}–{takrorPlan.maxDailyPages} bet. Sababini yozib qo'ying.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMissedReasonModal(false)}
                aria-label="Yopish"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {missedReasonError && (
              <div
                role="alert"
                className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
              >
                {missedReasonError}
              </div>
            )}

            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {[
                  'Vaqtim yetmadi',
                  'Safarda edim',
                  'Bemor edim / charchadim',
                  "Ish yoki o'qish ko'payib ketdi",
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setMissedReasonInput(preset);
                      setMissedReasonError(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer min-h-[36px] ${
                      missedReasonInput === preset
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div>
                <label
                  htmlFor="takror-missed-reason"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Qilmaganingiz sababi (majburiy)
                </label>
                <textarea
                  id="takror-missed-reason"
                  rows={3}
                  required
                  minLength={3}
                  maxLength={240}
                  autoFocus
                  value={missedReasonInput}
                  onChange={(e) => {
                    setMissedReasonInput(e.target.value);
                    if (missedReasonError) setMissedReasonError(null);
                  }}
                  placeholder="Masalan: Bugun ishdan kech qaytdim, ertaga ikki hissa takror qilib olaman..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#043931]/25 focus:border-[#043931]"
                />
                <p className="text-[11px] text-slate-500 mt-1 text-right font-mono tabular-nums">
                  {missedReasonInput.trim().length}/240
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="submit"
                disabled={savingTakrorOutcome}
                className="flex-1 py-3 px-4 rounded-xl bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 transition-colors cursor-pointer min-h-[44px] disabled:opacity-60"
              >
                {savingTakrorOutcome ? 'Saqlanmoqda...' : 'Sababni saqlash'}
              </button>
              <button
                type="button"
                onClick={() => setShowMissedReasonModal(false)}
                className="py-3 px-4 rounded-xl bg-slate-100 text-slate-800 text-sm font-medium hover:bg-slate-200 transition-colors cursor-pointer min-h-[44px]"
              >
                Bekor qilish
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
