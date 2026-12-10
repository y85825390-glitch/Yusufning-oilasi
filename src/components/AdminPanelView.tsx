import React, { useState } from 'react';
import { Check, MapPin, Megaphone, Shield, Trash2 } from 'lucide-react';
import { UZBEKISTAN_CITIES } from '../lib/prayers';
import type { MemberProfile, SiteConfig } from '../types';

interface AdminPanelViewProps {
  currentAdminUid: string;
  members: MemberProfile[];
  siteConfig: SiteConfig | null;
  onSaveSiteConfig: (values: {
    announcement: string;
    defaultCity: string;
  }) => Promise<void>;
  onDeleteMember: (targetUid: string) => Promise<void>;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  currentAdminUid,
  members,
  siteConfig,
  onSaveSiteConfig,
  onDeleteMember,
}) => {
  const [announcement, setAnnouncement] = useState(
    siteConfig?.announcement ?? ''
  );
  const [defaultCity, setDefaultCity] = useState(
    siteConfig?.defaultCity ?? 'Toshkent'
  );
  const [savingConfig, setSavingConfig] = useState(false);
  const [configToast, setConfigToast] = useState<string | null>(null);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [deletingUid, setDeletingUid] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavingConfig(true);
    try {
      await onSaveSiteConfig({ announcement, defaultCity });
      setConfigToast("Sayt sozlamalari saqlandi.");
      window.setTimeout(() => setConfigToast(null), 3000);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Sozlamalarni saqlashda xatolik yuz berdi."
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const handleConfirmDelete = async (targetUid: string) => {
    setErrorMsg(null);
    setDeletingUid(targetUid);
    try {
      await onDeleteMember(targetUid);
      setConfirmDeleteUid(null);
      setConfigToast("Foydalanuvchi saytdan o'chirildi.");
      window.setTimeout(() => setConfigToast(null), 3000);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Foydalanuvchini o'chirishda xatolik yuz berdi."
      );
    } finally {
      setDeletingUid(null);
    }
  };

  const otherMembers = members.filter((m) => m.uid !== currentAdminUid);

  return (
    <div className="space-y-6">
      <div className="bg-[#043931] text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-white/15 text-[#E6C567] flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Admin boshqaruv paneli</h2>
            <p className="text-xs text-emerald-100/85 mt-0.5">
              Saytga birinchi bo'lib kirganingiz uchun sizda sayt sozlamalari va a'zolarni o'chirish huquqi mavjud. Keyingi barcha foydalanuvchilar oddiy a'zo sifatida kiradi.
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <span className="text-xs text-emerald-100/80 block">Jami a'zolar</span>
          <span className="font-mono tabular-nums text-2xl font-bold text-[#E6C567]">
            {members.length}
          </span>
        </div>
      </div>

      {configToast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 font-medium">
          {configToast}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
        >
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 5 cols: Site Controls */}
        <form
          onSubmit={handleSaveConfig}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <Megaphone className="w-4 h-4 text-[#043931]" />
            <h3 className="text-base font-bold text-slate-900">
              Saytni boshqarish
            </h3>
          </div>

          <div>
            <label
              htmlFor="admin-announcement"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Oilaviy e'lon (barcha foydalanuvchilarga ko'rinadi)
            </label>
            <textarea
              id="admin-announcement"
              rows={3}
              maxLength={240}
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              placeholder="Masalan: Bugun juma namoziga barvaqt tayyorgarlik ko'raylik!"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#043931]/25 focus:border-[#043931]"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Bo'sh qoldirsangiz, e'lon ko'rinmaydi.
            </p>
          </div>

          <div>
            <label
              htmlFor="admin-default-city"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Yangi kirganlar uchun asosiy shahar
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="admin-default-city"
                value={defaultCity}
                onChange={(e) => setDefaultCity(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#043931]/25 focus:border-[#043931] min-h-[44px]"
              >
                {UZBEKISTAN_CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingConfig}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#043931] text-white text-sm font-semibold hover:bg-[#064e43] transition-colors cursor-pointer min-h-[44px] disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            {savingConfig ? 'Saqlanmoqda...' : 'Sayt sozlamalarini saqlash'}
          </button>
        </form>

        {/* Right 7 cols: Member Management & Removal */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Saytga kirgan foydalanuvchilar
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Keraksiz yoki noto'g'ri kiritilgan foydalanuvchilarni o'chirishingiz mumkin
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-slate-600">
              {otherMembers.length} oddiy a'zo
            </span>
          </div>

          {otherMembers.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Hozircha sizdan boshqa foydalanuvchi kirmagan. Keyingi kirgan odamlar oddiy a'zo sifatida shu ro'yxatda ko'rinadi.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {otherMembers.map((m) => {
                const isConfirming = confirmDeleteUid === m.uid;
                const isDeleting = deletingUid === m.uid;

                return (
                  <div
                    key={m.uid}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {m.displayName}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {m.familyRole} · {m.city} ·{' '}
                        <span className="font-mono tabular-nums">
                          {m.totalPoints} ball
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isConfirming ? (
                        <>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => handleConfirmDelete(m.uid)}
                            className="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors cursor-pointer min-h-[38px] disabled:opacity-60"
                          >
                            {isDeleting ? "O'chirilmoqda..." : "Ha, o'chirish"}
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteUid(null)}
                            className="px-3 py-2 rounded-xl bg-slate-100 text-slate-800 text-xs font-medium hover:bg-slate-200 transition-colors cursor-pointer min-h-[38px]"
                          >
                            Bekor
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteUid(m.uid)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 transition-colors cursor-pointer min-h-[38px]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          O'chirish
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
