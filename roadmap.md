# HustLevel rebrand

## Live AI endpoint verification
- [x] Verify screenshot extraction and import_program with a temporary account.
- [x] Correct and retest truncated coaching, saved summary, and cached second call; preserve model and output budgets. Seven tests passed.
- [x] Explicitly delete test programs before removing workouts and the temporary account; verify no test data remains.

## Exercise how-to text
- [x] Add nullable setup/execution columns to exercise media (read-only as before), regenerate types.
- [x] Show SETUP/EXECUTION in the demo sheet above the YouTube link; render nothing when both are empty.
- [x] Verify both states in the live app on an iPhone-sized screen, then delete the temporary account.

- [x] Render all replacement PNGs from the app SVG: three web icons, docs logo/cover, legacy JPG, 15 Android launcher layers and 11 splash images; remove unused source PNG. Verify original sizes, opaque RGB, dark corners and both volt colors.
- [x] Update visible names, metadata, palette, logo and SVG icons without changing data or behavior.
- [x] Verify desktop/iPhone-sized login and signup, metadata, icon serving and five existing routing/timer tests; preserve stored names, keys, URLs and Android signing/application identifiers. Signed-in appearance not verified: no requesting-user account/session available.

## Previous rebrand
- [x] Rename user-facing app names without changing the coach program.
- [x] Generate and install logo and all icon sizes.
- [x] Verify names, icon sizes, login and signup in the live app; verify Training logo and preserved program name in source. Signed-in visual check unavailable without a preview session.

## Exercise demo videos
- [x] Create read-only exercise media and add the 19 supplied demos; verify RLS and explicit read-only grants.
- [x] Add shared video sheet, session thumbnails, and separate Training play controls.
- [x] Verify player loads, closing removes iframe, row navigation, and missing-media/mobile layouts using isolated browser fixtures; app builds successfully. Real-account checks unavailable without a preview sign-in.

## Timers + Chat
- [x] Timer suite (7 types) with Select Timer sheet, mini timer, Training entry.
- [x] Chat schema, privacy rules, media storage, live updates, unread badge.
- [x] Chat list, DMs, conversation screen, reactions, unsend, workout posts, share toggle.
- [x] Tested with test accounts, then deleted them.

- [x] Apply migration "meal_suggest_values" (ai_calls meal_suggest kind, meals suggestion source) and regenerate types

## Activation, guest mode and invites
- [x] First-run program picker, next-workout card on rest/empty days, logging hint, quiet first visit.
- [x] Guest accounts (anonymous sign-in on), save-progress upgrade, guest AI allowance, install banner hidden for guests.
- [x] Invite links to a private crew or any group, /join page, honest share prompt, no auto-join for new accounts.
- [x] Tested guest and invite flows on a phone-sized screen with throwaway accounts, then deleted them.
