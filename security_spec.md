# Security Specification — Yusufning Oilasi

## 1. Data Invariants
1. **Strict Ownership**: A user (`request.auth.uid`) can only create, update, or delete their own `MemberProfile` (`/members/{uid}`), `UserPrivateInfo` (`/users/{uid}/private/info`), and `DailyPrayerLog` (`/members/{uid}/dailyLogs/{dateKey}`).
2. **PII Isolation**: User email addresses are stored exclusively in `/users/{userId}/private/info` and are strictly unreadable and unwritable by any other user. Public leaderboard documents in `/members/{memberId}` contain zero PII.
3. **Daily Score Bounds**: `todayPoints` must be between `0` and `150`, `todayCompletedCount` between `0` and `9`, and single-write `totalPoints` increments cannot exceed `+150`.
4. **Master Gate & Atomicity**: A `DailyPrayerLog` cannot exist without a parent `MemberProfile` at `/members/{memberId}` (`existsAfter` on create, `exists` on read/update/delete).
5. **Temporal Integrity & Immutability**: `createdAt` and `updatedAt` must strictly equal `request.time`. `uid`, `familyGroup`, and `createdAt` are immutable after creation.
6. **Verified Identity**: All writes require `request.auth != null` and `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Read/Write**: Writing to `/members/user1` with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Identity Spoofing**: Creating `/members/victim_uid` while signed in as `attacker_uid` -> `PERMISSION_DENIED`.
3. **Unverified Email**: Writing `/members/attacker_uid` with `email_verified: false` -> `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: Creating `/members/user1` with extra key `isAdmin: true` -> `PERMISSION_DENIED`.
5. **PII Leakage (Cross-User Read)**: Reading `/users/victim_uid/private/info` as `attacker_uid` -> `PERMISSION_DENIED`.
6. **Score Inflation Attack**: Updating `/members/user1` with `totalPoints: 999999` (+999999 in one write) -> `PERMISSION_DENIED`.
7. **Out-of-Bounds Daily Points**: Creating `/members/user1/dailyLogs/2026-12-10` with `dailyPoints: 500` -> `PERMISSION_DENIED`.
8. **ID Poisoning (Oversized / Invalid Path ID)**: Writing `/members/../../evil` or 200-char ID -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating `/members/user1` with backdated `createdAt` != `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: Updating `/members/user1` to change `uid` or `createdAt` -> `PERMISSION_DENIED`.
11. **Orphaned Daily Log**: Creating `/members/user1/dailyLogs/2026-12-10` when `/members/user1` does not exist -> `PERMISSION_DENIED`.
12. **Blanket Query Scraping**: Listing `/members` without matching `familyGroup == 'yusufning_oilasi'` or listing another user's `dailyLogs` -> `PERMISSION_DENIED`.
