# Security Specification — Bulk Handling Warehouse Firestore

## 1. Data Invariants
1. **Master Access Gate**: No unauthenticated or unapproved user may read or write `locations`, `arrival_transit`, `live_stock`, or `transactions`. Only verified Google accounts present in `warehouse_members/{uid}` with `active == true` (or the bootstrapped verified admin email `pererachamal325@gmail.com`) are active warehouse members.
2. **Admin Privilege Integrity**: Non-admin users cannot create, update, or delete `warehouse_members`, cannot delete `locations`, cannot create `arrival_transit` batches, and cannot modify or delete `transactions`.
3. **PII Isolation**: `warehouse_members` and `access_requests` contain user emails and can only be read by the document owner (`uid == request.auth.uid`) or an Admin.
4. **Identity & Temporal Integrity**: Every created `access_requests`, `locations`, `arrival_transit`, `live_stock`, and `transactions` record must bind `createdByUid` / `updatedByUid` / `uid` to `request.auth.uid` and `createdAt` / `updatedAt` to `request.time`.
5. **Strict Schema & Bounds**: All IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), all strings enforce explicit `.size()` bounds, all quantities are strictly `> 0`, and updates enforce `affectedKeys().hasOnly(...)` with `hasAll`/`hasOnly` on create.

## 2. Dirty Dozen Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated read** on `/live_stock` (`request.auth == null`).
2. **Unverified email write** (`request.auth.token.email_verified == false`) attempting to create `/access_requests/{uid}`.
3. **Self-assigned Admin escalation**: Operator creates `/warehouse_members/{uid}` with `{ role: "admin", active: true }`.
4. **Shadow field injection**: Member creates `/live_stock/stk_1` with extra ghost field `{ isVerified: true }`.
5. **Identity spoofing on transaction**: Member creates `/transactions/tx_1` with `createdByUid: "other_user_uid"`.
6. **Client-forged timestamp**: Member creates `/transactions/tx_1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
7. **PII scraping across users**: Non-admin member tries `get` on `/warehouse_members/someone_else_uid`.
8. **Negative or zero quantity poisoning**: Member creates `/live_stock/stk_1` with `quantity: -50` or `quantity: 0`.
9. **Resource poisoning (oversized string)**: Member writes `/locations/loc_1` with `code` of 5,000 characters.
10. **ID poisoning**: Member writes `/live_stock/bad.id$with@chars` violating `^[a-zA-Z0-9_\-]+$`.
11. **Unauthorized ledger tampering**: Non-admin member attempts `update` or `delete` on `/transactions/tx_1`.
12. **Revoked member access**: Inactive member (`active: false`) attempts `list` on `/live_stock` or `update` on `/arrival_transit/arr_1`.
