# PSY E4 backend guide (for the frontend team)

The backend is complete. Every page under `src/app` is a **bare test page** (unstyled, marked `// TEST UI`) that shows how to call the real backend. Restyle or rebuild them freely; keep the data calls and the guards.

Authentication is **email/username + password only** (no OAuth).

## Rules that keep the app secure

1. **Never** import `src/lib/supabase/admin.ts` (service role) outside server code. It starts with `import "server-only"`, so the build fails if you try.
2. **Writes go through Server Actions** in `src/actions/*`. Don't write tables from the browser. The only browser writes are Storage uploads via `compressAndUpload()`.
3. **Reads** happen in Server Components through the helpers in `src/lib/data/*`. They use the cookie client, so RLS applies.
4. **Never render HTML strings.** Module content is TipTap JSON; render it with `<RichText doc={...} />`. Search snippets come with `<mark>` delimiters; use `splitSnippet()`.
5. With `cacheComponents` on, anything that reads cookies/params must sit inside `<Suspense>`. See any test page for the pattern: the page renders `<Suspense><Inner/></Suspense>` and `Inner` awaits the data.
6. Pages call a guard first: `requireUserPage()` (student pages), `requireAdminPage()` (admin, 404 otherwise). Layouts already do this; keep it in pages too, because layouts and pages render in parallel.

## Calling Server Actions

Every action takes **one plain object** (or a single id) and returns:

```ts
type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: ErrorCode; message: string; fieldErrors?: Record<string, string> };
```

Actions never throw to the client. Show `message` in a toast. Use `fieldErrors` (keyed by field path) for inline form errors. Error codes and default messages are in `src/lib/result.ts`.

Some actions redirect on success (`signIn`, `signUp` when no email confirmation is needed, `signOut`, `updatePassword`, `deleteAccount`, `finishAttempt`).

Form validation: import the same zod schemas the server uses from `src/lib/validation/schemas.ts` (works with `react-hook-form` + `@hookform/resolvers/zod`).

```tsx
"use client";
import { startAttempt } from "@/actions/quiz";
const res = await startAttempt({ mode: "practice", moduleIds, types: ["multiple_choice"], count: 10 });
if (res.ok) router.push(`/practice/${res.data.attemptId}`);
else toast.error(res.message);
```

## Action reference

| File | Actions |
| --- | --- |
| `auth.ts` | `signIn({identifier, password, next?})`, `signUp({email, username, displayName, password})`, `signOut()`, `checkUsername(username)`, `requestPasswordReset({email})`, `updatePassword({password})` |
| `account.ts` | `updateProfile({displayName, course?, yearLevel?, section?})`, `changeUsername(username)`, `changePassword({currentPassword, newPassword})`, `uploadAvatarPath(path)`, `deleteAccount({password, confirm:"DELETE"})` |
| `modules.ts` | `createModule({title, id?, doc?})`, `saveModuleContent({moduleId, expectedUpdatedAt, meta, doc})`, `setStatus({moduleId, status})`, `duplicateModule(id)`, `trashModule(id)`, `restoreModule(id)`, `purgeModule(id)`, `purgeExpired()`, `restoreSection(id)`, `purgeSection(id)` |
| `locks.ts` | `claimEditLock(id)`, `heartbeat(id)`, `takeOverLock(id)`, `releaseLock(id)`; beacon: `POST /api/lock/release` with the module id as body. `claimEditLock` and `heartbeat` both claim the lock when it is free, already yours or stale (2 min), so a lock released by another tab or a late beacon heals itself; `held:false` means another admin holds a fresh lock. |
| `terms.ts` | `addGlossaryTerm({moduleId, sectionId, term, definition})`, `updateTerm({termId, is_enabled?, definition?, accepted_answers?, hidden_types?})`, `acceptSuggestion({moduleId, sectionId, term, sentence})`, `dismissSuggestion(...)`, `deleteTerm(id)` |
| `questions.ts` | `createQuestion(q)`, `updateQuestion({id, ...q})`, `deleteQuestion(id)`, `reorderQuestions({moduleId, ids})`, `setQuestionHidden({id, hidden})`, `previewAutoQuestions({moduleId, types?, count?})` |
| `flashcards.ts` | `createFlashcard({moduleId, front, back, frontImagePath?, backImagePath?})`, `updateFlashcard({id, ...})`, `deleteFlashcard(id)`, `reorderFlashcards({moduleId, ids})` |
| `labels.ts` | `upsertCategory`, `upsertSubject`, `upsertTag`, `mergeTags({sourceIds, targetId})`, `deleteLabel({kind, id})` |
| `quiz.ts` | `startAttempt({mode:"practice", moduleIds, types, count} \| {mode:"weak_spots", moduleIds?, types, count} \| {mode:"challenge", challengeId})`, `submitAnswer({attemptId, itemId, answer})`, `finishAttempt(attemptId)`, `retryWrong(attemptId)` |
| `challenges.ts` | `createChallenge`, `updateChallenge`, `setChallengeActive({id, active})`, `deleteChallenge(id)` |
| `users.ts` | `createUser`, `setRole({userId, role})`, `setActive({userId, active})`, `sendPasswordReset(userId)`, `deleteUser(userId)` |
| `settings.ts` | `updateSetting({key, value})` |
| `progress.ts` | `saveReadingProgress({moduleId, sectionId, index, total})`, `reviewFlashcard({keyTermId? \| manualFlashcardId?, result:"know"\|"learning"})` |

`questionSchema` is a discriminated union on `type`:
`multiple_choice` → `choices: [{id:"a".."f", text}]`, `correctChoiceId`; `identification` → `answer`, `acceptedAnswers`; `true_false` → `isTrue`.

## Data helpers (Server Components)

| Module | Functions |
| --- | --- |
| `lib/data/modules.ts` | `listLibraryModules(ctx, filters)`, `getReaderModule(ctx, {slug \| id})`, `getLabels(ctx)`, `searchContent(ctx, q)`, `splitSnippet(snippet)` |
| `lib/data/quiz.ts` | `getAttemptForPlay`, `getAttemptResults`, `getLeaderboard`, `listActiveChallenges`, `listMyAttempts`, `getWeakSummary` |
| `lib/data/flashcards.ts` | `getDeck(ctx, moduleIds, {reviewAll?, stillLearningOnly?})`, `countDueFlashcards(ctx)` |
| `lib/data/home.ts` | `getHomeData(ctx)` |
| `lib/data/admin.ts` | overview, module table, editor data, manual questions/flashcards, report, trash, settings, challenges, users (with emails, admin only), activity, audit log |

`ctx` comes from the guard: `const ctx = await requireUserPage();`

## Quiz flow

1. `startAttempt()` → `{attemptId}` → go to `/practice/[id]` or `/challenge/[id]`.
2. The play page loads `getAttemptForPlay()`: items contain **only** `id, position, type, prompt, prompt_image_path, choices, given_answer`. No answers.
3. `submitAnswer()` grades on the server. Practice returns `{mode:"practice", feedback:{isCorrect, correctAnswer, correctChoiceId, explanation}}`; challenge returns `{mode:"challenge", ok:true}`. The first answer is final.
4. `finishAttempt()` scores in SQL and redirects to the results page.
5. **Challenge answers stay hidden until the challenge's `ends_at`.** Challenges without an end date never reveal answers; the results page shows the score breakdown only. RLS enforces this, not just the UI.
6. The challenge timer in the browser is display-only. The server rejects answers after the time limit + 5 s (`TIME_UP`).

## Editor

`src/components/editor/ModuleEditor.tsx` is the production editor: structured module details, one card per section (heading, subheading, TipTap body), a formatting toolbar with tooltips, the Key Terms & glossary panel, cover upload and footer. Behaviour to keep when changing it:

- **Edit lock:** claimed on open, refreshed every 30 s and whenever the tab becomes visible, released by beacon on `pagehide`/unmount. Losing it shows a toast plus a banner pinned to the bottom of the viewport with *Take Over Lock*.
- **Saving:** through `saveModuleContent` with the `updatedAt` you loaded (`CONFLICT` if someone saved in between). Send the output of `sanitizeDoc()`, never raw `editor.getJSON()`: ProseMirror attrs are null-prototype objects, which React's Server Action serializer rejects and sends as `null` (that dropped image paths and showed "Invalid image path (missing)").
- **Unsaved work:** backed up to `localStorage` every 10 s (`pq:editor:draft:v2:{id}`), and `useUnsavedChangesGuard(dirty)` warns before leaving (see *UI helpers*).
- **Extensions:** use the list from `components/editor/extensions`; it matches the server whitelist in `lib/content/schema.ts`.
- **Images:** inserted as `{type:"image", attrs:{path, alt, caption, width, height}}` (path, not URL). Alt text is required (asked with `dialog.prompt`). Pasted or dropped image files go through the same upload; `<img>` tags from other sites are ignored, and images without a valid path for this module are dropped on save with a notice (`stripInvalidImages`).
- **Quote button:** wraps the block in a blockquote and bolds its text. Bold text inside quotes is not extracted as a key term.

Document import (Word, PDF, PowerPoint): `components/admin/ModuleUploadWizard.tsx` + `lib/content/document-import.ts` (Word via `lib/content/docx-import.ts`). `components/editor/DocxImport.tsx` is a disabled placeholder.

## Images

```ts
import { compressAndUpload } from "@/lib/images/compress";
const img = await compressAndUpload(file, "module" | "cover" | "avatar", moduleIdOrUserId);
// module/cover → store img.path in content / cover_path; avatar → call uploadAvatarPath(img.path)
```

Build URLs at render time with `moduleImageUrl(path)`. Valid module image paths are `{moduleId}/{uuid}.webp` or `{moduleId}/cover-{uuid}.webp` (`IMAGE_PATH_RE`); Storage RLS enforces the same pattern.

## UI helpers

- **Toasts:** `toast.success|error|info(message)` from `components/ui/Toaster` (mounted in the root layout).
- **Dialogs:** never use `window.alert/confirm/prompt`. Use `dialog` from `components/ui/Dialog` (also mounted in the root layout); it matches the key-term modal design and animates in and out:
  ```ts
  if (await dialog.confirm({ title: "Delete Module?", message: "…", confirmLabel: "Delete" })) { … }
  const alt = await dialog.prompt({ title: "Describe This Image", label: "Alt Text", required: true }); // null if cancelled
  await dialog.alert({ title: "Saved" });
  ```
- **Unsaved changes:** `useUnsavedChangesGuard(isDirty, { message? })` from `hooks/useUnsavedChangesGuard` asks with a dialog before in-app link clicks and Back/Forward, and uses the browser prompt on tab close or reload. Links can opt out with `data-skip-unsaved-guard`. Used by the module editor and the account page.
- **Text style:** headings, labels, buttons, tabs and options use Title Case ("Key Terms", "Save as Draft"); sentences, hints and loading messages use sentence case.

## Scripts

`npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck` · `npm test` (unit tests) · `npm run test:db` (database security checks, no Docker needed) · `npm run db:push` · `npm run db:types` · `npm run db:seed` (regenerate `supabase/seed.sql`) · `npm run db:bundle` (build `setup.sql` / `fresh.sql` / `replace-modules.sql`) · `npm run db:images` (upload default module pictures)
