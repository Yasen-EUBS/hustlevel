# Activation + friend invites

## Current first-minute flow (as found)
1. Link opens `/` and redirects to `/training`. The signed-out gate sends the user to `/auth`, which opens in **Log in** mode. They have to spot "No account? Sign up" first.
2. Sign up asks for display name, email and password (min 6). Auto-confirm is on, so they land on `/training` right away. If a session is ever missing, they see the toast "Check your email" and get stuck.
3. A database trigger creates their profile with `program_id` = NULL, which means the default program ("Yasen's Program", full body Mon/Wed/Fri, with REST DAY rows Tue/Thu/Sat and nothing on Sun). It also adds them to the "NSS Squad" group chat automatically. Sharing is off.
4. What Training shows: logo, Timers, Training guide, month, week strip, program name, day title, then **Start Session** and the exercise list.
   - On Tue/Thu/Sat they see a "REST DAY" card that still has a Start Session button.
   - On Sunday they see "No session scheduled for this day." with no next step.
   - The "Food" announcement sheet shows up on top on the first visit.
5. Taps to the logging screen: Sign up link (1), the form (3 fields plus submit), dismiss the Food announcement (1), Start Session (1). That is about 6 taps and 3 screens before the session screen. Then they enter weight and reps and tick the set (3 or more interactions). No hint explains this.
6. Add to Home Screen: a card under the sign-in form, then a slim banner above the tabs on signed-in pages (not inside a session).

## Friction, ranked by how likely it is to make someone quit
1. **Landing on a rest day or Sunday.** About 4 of 7 days hit "REST DAY" or a dead end with no way to the next workout. This is the most likely reason people open the app and log nothing.
2. **Nothing explains how to log a set** on the session screen (enter kg, enter reps, tick). People open a session and leave without ticking. This matches the 5–6 "opened, no set" users.
3. **The program is chosen silently.** The default is the owner's own program, and switching is hidden behind the program name. Women's/AM07 users may not know they can switch.
4. **Too many first-visit popups.** The Food announcement sheet and the install banner compete with "Start".
5. **The auth page opens in Log in mode** for an invite or new link.
6. A long Training header (guide, timers, coach notes) puts the main button lower on small phones.

## Part 1: proposed changes (smallest set)
- **First-run program pick.** Shown once, when the user has no `program_id`, no sessions and no `hl_onboarded` flag. One full-screen card lists the built-in and shared programs (name, days per week). One tap sets `profiles.program_id`, or "Use default" leaves it NULL. Then it goes straight on.
- **"Next workout" instead of dead ends.** On a rest day or an empty day, Training shows "Rest day. Next: FULL BODY 2 · Wed" with a **Start it today** button. That button opens that program day with `date = today`. The rest-day "Start Session" button is hidden.
- **Jump straight in.** On first run, after picking a program, open the session screen for today's workout, or the next one.
- **One-time logging hint** on the session screen: a small coach mark on the first set row: "Enter kg and reps, then tap ✓." It disappears after the first ticked set (`hl_hint_set_v1`).
- **Quiet first visit.** Hide the Food announcement and the install banner until the user has completed one set. Keep the install card on the auth page.
- **Auth defaults to Sign up** when the URL has `?next=/join/...` or `?mode=signup`.
- Progression, AI coach, import, swaps and privacy logic stay untouched. The session screen keeps its current saving behaviour.

Files: `training.tsx`, `session.$dayId.tsx` (hint only), `auth.tsx`, new `src/components/FirstRun.tsx`, `FoodAnnouncement`/`InstallPrompt` gating, a small pure `nextWorkoutDay()` in `src/lib/titan.ts` with a unit test. No database change for Part 1.

## Part 2: invite link `/join/<code>`
**Data (one migration)**
- New `group_invites`: `code` text primary key (22 random url-safe characters, 128-bit, created in the database), `conversation_id`, `created_by`, `created_at`, `revoked_at`. RLS: the creator can select and update (revoke) their own rows. There is no public read.
- `create_group_invite(conversation_id uuid default null)` SECURITY DEFINER. It requires the caller to be signed in. If no conversation is given, it creates a new group "<Name>'s crew" with the caller as a member. It requires the caller to be a member, then returns the code. It reuses an active code for the same creator and group.
- `redeem_group_invite(code text)` SECURITY DEFINER. It requires the caller to be signed in and checks that the code exists and is not revoked. It inserts `conversation_members` with ON CONFLICT DO NOTHING and returns `conversation_id` and the group name. It returns the same generic error for unknown and revoked codes, has a per-user rate limit, and gives no data before joining.
- Clients still never insert `conversation_members` directly; that rule stays.
- Revoking is `update group_invites set revoked_at = now()` by the creator.

**UI**
- Me page: an "Invite friends" row. It calls `create_group_invite` and builds `${window.location.origin}/join/${code}`. It uses `navigator.share` with a fallback to copy. Next to it: "Revoke link".
- A Share button in the group chat header that does the same for that group.
- New route `src/routes/join.$code.tsx`: top-level, no data in `head()`, generic OG text.
  - Signed out: it shows "You're invited to HustLevel" and a **Sign up** button that goes to `/auth?mode=signup&next=/join/<code>` (the `?next=` handling already exists). After sign-up, the user comes back to `/join/<code>`.
  - Signed in: it calls redeem and goes to `/chat/<id>`.
- After joining, one prompt: "Share your workouts with <group>? Members see your lifts and you appear on leaderboards. You can change this in Me." Buttons: Share / Keep private. "Share" sets `share_workouts = true`. It is never turned on silently.

Files: new migration; `me.tsx`; `chat.$conversationId.tsx` (Share button); new `join.$code.tsx` and `SharePrompt.tsx`; `auth.tsx` (mode param); regenerated types; AGENTS.md rule.

## Risks
- **Auth redirects.** `/join/*` must stay outside `_authenticated` and pass through the existing `oauthReturnPath` check; I will confirm it allows `/join/…`. The confirmation email link already uses `next`.
- **Home-screen app.** iOS opens shared links in Safari, not the installed app, so the friend joins in Safari. That is fine because the account is the same. The installed app uses `start_url`, so nothing changes there.
- **Existing users.** First-run checks "no sessions and no program pick", so existing lifters never see it. Hint and popup flags are per device.
- **RLS.** The share setting is global (`share_workouts`), not per group. "Share with this group" actually shares with every signed-in user who can see shared workouts. The prompt wording must say so honestly, unless you want per-group sharing (a bigger change).
- **NSS Squad.** Every new account is still added to it by the trigger, so invited friends end up in two groups.

## Decisions needed
1. Should invites go to a **new private group per inviter**, or to an existing group the user chooses (including NSS Squad)?
2. Keep auto-joining every new account to NSS Squad, or stop that for invited sign-ups?
3. Sharing is global today. Should the prompt say "share with everyone on HustLevel", or do you want true per-group sharing (needs RLS changes)?
4. First-run program list: should it show the built-in programs only, or also programs other users imported (e.g. Women's Program, AM07)?
5. Should "Start it today" on a rest day be allowed, or only "Next workout: Wed" as information?
