import React, { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BellOff,
  Check,
  Clock,
  Flame,
  LogOut,
  Send,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  calculatePrayerSchedule,
  createEmptyDailyLog,
  DEED_ITEMS,
  getLast7Days,
  getMotivationRank,
  getTodayDateKey,
  MAX_DAILY_POINTS,
} from '../lib/prayers';
import type {
  ActionKey,
  DailyPrayerLog,
  FamilyRole,
  MadhabType,
  MemberProfile,
} from '../types';
import { ProfileSetupForm } from './ProfileSetupForm';

interface CabinetViewProps {
  member: MemberProfile;
  dailyLogs: Record<string, DailyPrayerLog>;
  now: Date;
  myRankPosition: number | null;
  totalMembersCount: number;
  notificationPermission: NotificationPermission;
  notificationsSupported: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onRequestNotificationPermission: () => Promise<NotificationPermission>;
  onSendTestNotification: () => Promise<void>;
  onToggleAction: (dateKey: string, actionKey: ActionKey) => Promise<void>;
  onUpdateProfile: (values: {
    displayName: string;
    familyRole: FamilyRole;
    city: string;
    madhab: MadhabType;
    notificationsEnabled: boolean;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const CabinetView: React.FC<CabinetViewProps> = ({
  member,
  dailyLogs,
  now,
  myRankPosition,
  totalMembersCount,
  notificationPermission,
  notificationsSupported,
  soundEnabled,
  onToggleSound,
  onRequestNotificationPermission,
  onSendTestNotification,
  onToggleAction,
  onUpdateProfile,
  onSignOut,
}) => {
  const todayKey = getTodayDateKey(now);
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [showSettings, setShowSettings] = useState(false);
  const [pendingAction, setPendingAction] = useState<ActionKey | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const days7 = useMemo(() => getLast7Days(now), [todayKey]);

  const schedule = useMemo(
    () => calculatePrayerSchedule(member.city, member.madhab, now),
    [member.city, member.madhab, now]
  );

  const activeLog =
    dailyLogs[selectedDateKey] ?? createEmptyDailyLog(member.uid, selectedDateKey);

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
    setShowSettings(false);
    setSavedToast("Shaxsiy ma'lumotlar yangilandi.");
    window.setTimeout(() => setSavedToast(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Top Header Strip of Personal Cabinet */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Shaxsiy kabinet · {member.familyRole} · {member.city}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            Assalomu alaykum, {member.displayName}
          </h1>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer min-h-[44px] whitespace-nowrap shrink-0"
          >
            <Settings className="w-4 h-4" />
            {showSettings ? 'Amallarga qaytish' : 'Sozlamalar'}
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

      {showSettings ? (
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
                  {activeLog.completedCount}/9 amal
                </span>
              </div>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2">
                {activeLog.dailyPoints} / {MAX_DAILY_POINTS}
              </p>
              <div className="w-full h-2 bg-slate-100 rounded-full mt-3 overflow-hidden">
                <div
                  className="h-full bg-[#043931] transition-all duration-200"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((activeLog.dailyPoints / MAX_DAILY_POINTS) * 100)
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

            {/* Right 5 cols: Extra Daily Good Deeds */}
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
                  +50 ballgacha
                </span>
              </div>

              <div className="divide-y divide-slate-100">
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
    </div>
  );
};
