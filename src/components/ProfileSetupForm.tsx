import React, { useState } from 'react';
import { Check, MapPin, User } from 'lucide-react';
import { FAMILY_ROLES, UZBEKISTAN_CITIES } from '../lib/prayers';
import type { FamilyRole, MadhabType } from '../types';

interface ProfileSetupFormProps {
  initialName?: string;
  initialRole?: FamilyRole;
  initialCity?: string;
  initialMadhab?: MadhabType;
  initialNotifications?: boolean;
  submitLabel: string;
  title: string;
  subtitle: string;
  onSubmit: (values: {
    displayName: string;
    familyRole: FamilyRole;
    city: string;
    madhab: MadhabType;
    notificationsEnabled: boolean;
  }) => Promise<void>;
}

export const ProfileSetupForm: React.FC<ProfileSetupFormProps> = ({
  initialName = '',
  initialRole = 'Farzand',
  initialCity = 'Toshkent',
  initialMadhab = 'hanafi',
  initialNotifications = true,
  submitLabel,
  title,
  subtitle,
  onSubmit,
}) => {
  const [displayName, setDisplayName] = useState(initialName);
  const [familyRole, setFamilyRole] = useState<FamilyRole>(initialRole);
  const [city, setCity] = useState(initialCity);
  const [madhab, setMadhab] = useState<MadhabType>(initialMadhab);
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    initialNotifications
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = displayName.trim();
    if (trimmed.length < 2) {
      setErrorMsg("Iltimos, ismingizni kamida 2 ta harf bilan kiriting.");
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        displayName: trimmed,
        familyRole,
        city,
        madhab,
        notificationsEnabled,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Saqlashda xatolik yuz berdi. Qaytadan urinib ko'ring."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto"
    >
      <div className="mb-6">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{title}</h2>
        <p className="text-sm text-slate-600 mt-1">{subtitle}</p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
        >
          {errorMsg}
        </div>
      )}

      <div className="space-y-5">
        <div>
          <label
            htmlFor="member-display-name"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Ismingiz (reyting jadvalida ko'rinadi)
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="member-display-name"
              type="text"
              required
              minLength={2}
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Masalan: Yusufbek"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#043931]/25 focus:border-[#043931] min-h-[44px]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="member-family-role"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Oiladagi o'rningiz
            </label>
            <select
              id="member-family-role"
              value={familyRole}
              onChange={(e) => setFamilyRole(e.target.value as FamilyRole)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#043931]/25 focus:border-[#043931] min-h-[44px]"
            >
              {FAMILY_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="member-city"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Shahar (namoz vaqtlari uchun)
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="member-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#043931]/25 focus:border-[#043931] min-h-[44px]"
              >
                {UZBEKISTAN_CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div>
          <span className="block text-sm font-medium text-slate-800 mb-1.5">
            Asr namozi hisoblash mazhabi
          </span>
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setMadhab('hanafi')}
              className={`py-2 px-3 rounded-lg text-sm font-medium transition-colors cursor-pointer min-h-[44px] ${
                madhab === 'hanafi'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hanafiy (tavsiya)
            </button>
            <button
              type="button"
              onClick={() => setMadhab('shafi')}
              className={`py-2 px-3 rounded-lg text-sm font-medium transition-colors cursor-pointer min-h-[44px] ${
                madhab === 'shafi'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Shofe'iy
            </button>
          </div>
        </div>

        <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
          <input
            type="checkbox"
            checked={notificationsEnabled}
            onChange={(e) => setNotificationsEnabled(e.target.checked)}
            className="mt-0.5 w-5 h-5 rounded accent-[#043931] cursor-pointer"
          />
          <div className="text-sm">
            <span className="font-medium text-slate-900 block">
              Har namoz vaqti kirganda eslatma yuborish
            </span>
            <span className="text-slate-600 text-xs">
              Bomdod, Peshin, Asr, Shom va Xufton vaqtlari kirganda xabar va ovozli ogohlantirish olasiz.
            </span>
          </div>
        </label>
      </div>

      <div className="mt-6 flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#043931] text-white text-sm font-semibold hover:bg-[#064e43] active:scale-[0.98] transition-all cursor-pointer min-h-[48px] disabled:opacity-60"
        >
          <Check className="w-4 h-4" />
          {saving ? 'Saqlanmoqda...' : submitLabel}
        </button>
      </div>
    </form>
  );
};
