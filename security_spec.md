# Security Specification — Mes ressources

## 1. Data Invariants
1. Every document under `/users/{userId}` belongs strictly to the authenticated user matching `userId`.
2. Users can only read or write their own profile, metadata (`goals`, `debts`, `budgets`), and monthly documents (`items`, `days`).
3. No blanket `read` or `list` rules exist; `users` cannot be enumerated.
4. All writes require `request.auth != null` and `request.auth.token.email_verified == true`.
5. `ownerId`, `createdAt`, and `monthKey` are immutable after creation.
6. Every timestamp (`createdAt`, `updatedAt`) must equal `request.time`.
7. All arrays and maps are strictly bounded (`goals <= 200`, `debts <= 200`, `budgets <= 100`, `items <= 1000`, `days <= 32`).
8. All document IDs match `isValidId` (`monthKey` matches `^[0-9]{4}-[0-9]{2}$`; `docId` must equal `meta`).
9. Unknown/shadow fields are rejected on both create and update via `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/users/uidA`.
2. Cross-user read on `/users/uidB` while authenticated as `uidA`.
3. Cross-user list query on `/users/uidB/months` while authenticated as `uidA`.
4. Unverified email user writing `/users/uidA` (`email_verified: false`).
5. Profile create with spoofed `ownerId: "uidB"` by `uidA`.
6. Profile update adding shadow field `isAdmin: true`.
7. Profile update mutating immutable `createdAt` or `ownerId`.
8. Profile create with client-forged timestamp (`createdAt != request.time`).
9. Profile update with invalid `palette: "neon"` or `displayName` > 60 chars.
10. `/users/uidA/data/other` write where `docId != 'meta'`.
11. `/users/uidA/months/2027-99-evil` write with invalid `monthKey` format.
12. `/users/uidA/months/2027-01` write where `data.monthKey != '2027-01'` or `items` > 1000.
