# Lux Unblocker Firestore Security Specification

## 1. Data Invariants
1. **SiteConfig (`/siteConfig/global`)**: Only verified operators (`isAdmin()`) may create or update the global site policy. Every string field is strictly bounded in length, `chatSlowmodeSeconds` is bounded `0..60`, `protectSource` is boolean, and `updatedAt` must equal `request.time`.
2. **ProxyNode (`/proxyNodes/{nodeId}`)**: Only verified operators (`isAdmin()`) may create, update, or delete cloud proxy endpoints. URLs must strictly match `^(https?|wss?)://.+` (max 400 chars) and `createdBy` / `createdAt` are immutable after creation.
3. **ChatMessage (`/chatMessages/{messageId}`)**: Only non-muted signed-in users may post messages, `authorUid` must equal `request.auth.uid`, `text` is 1..400 chars, `handle` is 1..24 chars, optional `replyToHandle` (`<= 24`) / `replyToText` (`<= 120`), `createdAt == request.time`, non-admins cannot assign `role: "operator"` or spoof an unassigned elevated role (`owner`, `admin`, `moderator`, `vip`, `supporter`), and messages are rejected when `siteConfig/global.chatLocked == true` (unless posted by an admin). Moderators and Admins may delete any message.
4. **AdminOperator (`/admins/{uid}`)**: Users cannot self-assign admin status; only existing verified admins may add or remove entries in `/admins/{uid}`.
5. **UserRole (`/userRoles/{uid}`)**: Signed-in users may read roles (`limit <= 100`), but ONLY verified admins (`isAdmin()`) may create, update, or delete `/userRoles/{uid}` (`owner`, `admin`, `moderator`, `vip`, `supporter`, `member`, `muted`) with `updatedBy == request.auth.uid` and `updatedAt == request.time`.
6. **UserDirectory (`/userDirectory/{uid}`)**: Signed-in users may read public handles (no PII stored) and may only create/update their own document (`uid == request.auth.uid`) with `updatedAt == request.time`.
7. **DmThread (`/dmThreads/{threadId}`) & DmMessage (`/dmThreads/{threadId}/messages/{messageId}`)**: Signed-in non-muted participants may check existence of their own canonical `{uidA}_{uidB}` thread (`resource == null` scoped strictly to thread IDs matching `^uid_` or `_uid$`) and read/list/create/update threads where `request.auth.uid in participants`; `senderUid` must equal `request.auth.uid` and `createdAt`/`updatedAt` must equal `request.time`.
8. **UserSettings (`/userSettings/{uid}`)**: Private per-user cloud-synced portal, theme, glassmorphism, audio visualizer, proxy, and Supabase preferences. Strictly isolated (`get`, `create`, `update`, `delete` allowed ONLY when `request.auth.uid == uid`; `list` denied). `uid` must match path `{uid}`, strings and enums are strictly bounded, `visualizerSensitivity` is bounded `0.4..2.5`, and `updatedAt == request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated write to `/siteConfig/global` (`{ lockdownEnabled: true }`).
2. Non-admin verified user updating `/siteConfig/global` (`{ appsEnabled: false }`).
3. Unverified email user (`email_verified: false`) spoofing admin email on `/siteConfig/global`.
4. Admin writing a shadow field (`{ ...validSiteConfig, shadowFlag: true }`) to `/siteConfig/global`.
5. Admin writing an unbounded `pinnedGameIds` array (>100 elements) or out-of-range `chatSlowmodeSeconds: 999` to `/siteConfig/global`.
6. Non-admin creating a proxy node in `/proxyNodes/node1`.
7. Admin creating a proxy node with `javascript:alert(1)` URL in `/proxyNodes/bad`.
8. Unauthenticated user creating a message in `/chatMessages/m1`.
9. Authenticated user spoofing `authorUid: "someone-else"` in `/chatMessages/m2`.
10. Non-admin / non-assigned user setting `role: "operator"`, `"admin"`, `"owner"`, or `"vip"` in `/chatMessages/m3`.
11. Muted user (`/userRoles/{uid}.role == 'muted'`) posting to `/chatMessages/m4` or `/dmThreads/{threadId}/messages/m1`.
12. Non-admin user creating/modifying `/admins/self` or `/userRoles/self` to escalate privileges or unmute themselves.
13. Signed-in user reading, probing non-existent third-party thread IDs, or posting to `/dmThreads/other1_other2/messages/m1` where they are not a participant.
14. Signed-in user overwriting someone else's `/userDirectory/{otherUid}` handle.
15. Signed-in user reading, writing, or listing another user's `/userSettings/{otherUid}` preferences or injecting a shadow field into their own `/userSettings/{uid}`.
16. Signed-in user setting out-of-range `visualizerSensitivity: 99` or invalid `themeMode: "invalid"` in `/userSettings/{uid}`.
