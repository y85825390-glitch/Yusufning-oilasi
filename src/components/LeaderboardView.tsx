import React, { useMemo, useState } from 'react';
import { Award, Crown, Medal, Search, Trophy, UserPlus } from 'lucide-react';
import { getMotivationRank, getTodayDateKey } from '../lib/prayers';
import type { MemberProfile } from '../types';

interface LeaderboardViewProps {
  members: MemberProfile[];
  loading: boolean;
  currentUid: string | null;
  onSignInRequest: () => void;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  members,
  loading,
  currentUid,
  onSignInRequest,
}) => {
  const [sortMode, setSortMode] = useState<'total' | 'today'>('total');
  const [searchQuery, setSearchQuery] = useState('');
  const todayKey = getTodayDateKey();

  const sortedMembers = useMemo(() => {
    const getEffectiveTodayPoints = (m: MemberProfile) =>
      m.todayDate === todayKey ? m.todayPoints : 0;

    const list = [...members].sort((a, b) => {
      if (sortMode === 'today') {
        const diff = getEffectiveTodayPoints(b) - getEffectiveTodayPoints(a);
        if (diff !== 0) return diff;
      }
      if (b.totalPoints !== a.totalPoints) {
        return b.totalPoints - a.totalPoints;
      }
      return b.totalPrayersCompleted - a.totalPrayersCompleted;
    });

    return list.map((member, index) => ({
      ...member,
      rankPosition: index + 1,
      effectiveTodayPoints: getEffectiveTodayPoints(member),
      effectiveTodayCount:
        member.todayDate === todayKey ? member.todayCompletedCount : 0,
    }));
  }, [members, sortMode, todayKey]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedMembers;
    return sortedMembers.filter(
      (m) =>
        m.displayName.toLowerCase().includes(q) ||
        m.familyRole.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q)
    );
  }, [sortedMembers, searchQuery]);

  const topThree = sortedMembers.slice(0, 3);

  if (!currentUid) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 text-center max-w-2xl mx-auto">
        <div className="w-14 h-14 rounded-2xl bg-[#043931]/10 text-[#043931] flex items-center justify-center mx-auto mb-4">
          <Trophy className="w-7 h-7" />
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
          Yusufning Oilasi — Reyting Jadvali
        </h2>
        <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto">
          Oila a'zolarining kunlik namozlari va amallari bo'yicha jonli o'rinlarni ko'rish hamda musobaqada qatnashish uchun tizimga kiring.
        </p>
        <button
          type="button"
          onClick={onSignInRequest}
          className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#043931] text-white text-sm font-semibold hover:bg-[#064e43] transition-colors cursor-pointer min-h-[48px]"
        >
          <UserPlus className="w-4 h-4" />
          Ro'yxatdan o'tish va qo'shilish
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Rag'bat va oilaviy musobaqa · {members.length} nafar a'zo
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            Oilaviy Reyting Jadvali
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setSortMode('total')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[38px] ${
                sortMode === 'total'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Umumiy reyting
            </button>
            <button
              type="button"
              onClick={() => setSortMode('today')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[38px] ${
                sortMode === 'today'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bugungi natija
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="A'zo yoki shahar..."
              className="w-full sm:w-52 pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#043931]/20 focus:border-[#043931] min-h-[44px]"
            />
          </div>
        </div>
      </div>

      {/* Top 3 Podium Cards */}
      {!loading && topThree.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {topThree.map((member) => {
            const isFirst = member.rankPosition === 1;
            const isSecond = member.rankPosition === 2;
            const rankTitle = getMotivationRank(member.totalPoints).title;
            const isMe = member.uid === currentUid;

            return (
              <div
                key={member.uid}
                className={`rounded-2xl p-5 border ${
                  isFirst
                    ? 'bg-[#043931] border-[#043931] text-white'
                    : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    {isFirst ? (
                      <Crown className="w-4 h-4 text-[#E6C567]" />
                    ) : isSecond ? (
                      <Medal className="w-4 h-4 text-slate-500" />
                    ) : (
                      <Award className="w-4 h-4 text-amber-700" />
                    )}
                    <span className="font-mono tabular-nums">
                      {member.rankPosition}-o'rin
                    </span>
                  </div>
                  <span
                    className={`text-xs ${
                      isFirst ? 'text-emerald-100/80' : 'text-slate-500'
                    }`}
                  >
                    {rankTitle}
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-lg font-bold truncate">
                    {member.displayName} {isMe ? '(Siz)' : ''}
                  </p>
                  <p
                    className={`text-xs mt-0.5 ${
                      isFirst ? 'text-emerald-100/80' : 'text-slate-500'
                    }`}
                  >
                    {member.familyRole} · {member.city}
                  </p>
                </div>

                <div
                  className={`mt-4 pt-4 border-t flex items-center justify-between text-xs ${
                    isFirst ? 'border-white/15' : 'border-slate-100'
                  }`}
                >
                  <div>
                    <span
                      className={
                        isFirst ? 'text-emerald-100/75 block' : 'text-slate-500 block'
                      }
                    >
                      Bugun
                    </span>
                    <span className="font-mono tabular-nums font-bold text-sm">
                      +{member.effectiveTodayPoints} ball
                    </span>
                  </div>
                  <div className="text-right">
                    <span
                      className={
                        isFirst ? 'text-emerald-100/75 block' : 'text-slate-500 block'
                      }
                    >
                      Jami ball
                    </span>
                    <span
                      className={`font-mono tabular-nums font-bold text-base ${
                        isFirst ? 'text-[#E6C567]' : 'text-[#043931]'
                      }`}
                    >
                      {member.totalPoints}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Leaderboard Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-12 bg-slate-100 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              Hech qanday a'zo topilmadi.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Qidiruv so'zini tozalang yoki kunlik amallaringizni belgilab birinchi o'ringa chiqing.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50/70">
                  <th className="py-3.5 px-4 sm:px-5 w-20">O'rin</th>
                  <th className="py-3.5 px-4 sm:px-5">Oila a'zosi</th>
                  <th className="py-3.5 px-4 hidden md:table-cell">Daraja</th>
                  <th className="py-3.5 px-4 text-right">Bugun</th>
                  <th className="py-3.5 px-4 text-right hidden sm:table-cell">
                    Ketma-ket
                  </th>
                  <th className="py-3.5 px-4 sm:px-5 text-right">Jami ball</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredMembers.map((member) => {
                  const isMe = member.uid === currentUid;
                  const level = getMotivationRank(member.totalPoints).title;

                  return (
                    <tr
                      key={member.uid}
                      className={`transition-colors ${
                        isMe
                          ? 'bg-[#043931]/[0.05] font-medium'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3.5 px-4 sm:px-5 font-mono tabular-nums font-bold text-slate-900">
                        #{member.rankPosition}
                      </td>
                      <td className="py-3.5 px-4 sm:px-5">
                        <div className="font-semibold text-slate-900">
                          {member.displayName}{' '}
                          {isMe && (
                            <span className="text-xs font-medium text-[#043931]">
                              (Siz)
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">
                          {member.familyRole} · {member.city}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 hidden md:table-cell text-xs text-slate-600">
                        {level}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800">
                        <div>+{member.effectiveTodayPoints}</div>
                        <div className="text-[11px] text-slate-500">
                          {member.effectiveTodayCount}/9 amal
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 hidden sm:table-cell">
                        {member.streakDays} kun
                      </td>
                      <td className="py-3.5 px-4 sm:px-5 text-right font-mono tabular-nums font-bold text-[#043931]">
                        {member.totalPoints}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
