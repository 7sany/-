# Safir Visa AI — Security Specification (v2 Split-Pricing & Approval)

## 1. Data Invariants
1. **Zero-Trust Split Pricing**: Public `/visas/{visaId}` documents NEVER contain prices. Confidential pricing is split across three isolated collections:
   - `/visas_admin_prices/{visaId}`: `settlement`, `traveler`, `companies` — strictly `isAdmin()`.
   - `/visas_company_prices/{visaId}`: `companies` — strictly `isAdmin() || isApprovedCompany()`.
   - `/visas_traveler_prices/{visaId}`: `traveler` — strictly `isAdmin() || isApprovedTraveler()`.
2. **Mandatory Admin Approval Gate**: Newly registered users in `/users/{uid}` MUST start with `role == 'pending'` and `commissionNote == ''`. Clients CANNOT modify their own `role` or `commissionNote`.
3. **PII Isolation**: `/users/{uid}` `get` is restricted to `isAdmin() || request.auth.uid == uid`; `list` is strictly `isAdmin() && request.query.limit <= 200`.
4. **Immutable Audit & Server Time**: `uid`, `email`, and `createdAt` are immutable after creation; `updatedAt == request.time` on every write; `updatedBy == request.auth.uid`.
5. **Bounded Queries & Payloads**: Every `list` requires `request.query.limit <= 200`, every string is size-bounded verbatim to `firebase-blueprint.json`, and every doc ID matches `isValidId()`.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated visitor attempting `get` or `list` on `/visas_admin_prices`.
2. Approved `company` user attempting `get` or `list` on `/visas_admin_prices` (cannot see `settlement`).
3. Approved `company` user attempting `get` or `list` on `/visas_traveler_prices`.
4. Approved `traveler` user attempting `get` or `list` on `/visas_company_prices`.
5. `pending` or `blocked` user attempting `list` on `/visas_company_prices` or `/visas_traveler_prices`.
6. New client creating `/users/{ownUid}` with `role: 'company'` (self-approval bypass attempt).
7. New client creating `/users/{ownUid}` with `commissionNote: '50% discount'`.
8. Existing client updating `/users/{ownUid}` to change `role` from `'pending'` to `'company'`.
9. Client A attempting `get` on `/users/{clientBUid}` or `list` on `/users` (PII scraping).
10. Admin spoofing (`email: 'info@safirbaghdad.com'`, `email_verified: false`) writing `/visas_admin_prices/v1`.
11. Admin creating `/visas/v1` with shadow field `settlement: '90$'` in the public catalog collection.
12. Any user attempting `create` / `update` / `delete` on `/admins/{uid}`.
