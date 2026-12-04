# PsychQuest backend guide (for the frontend team)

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
| `locks.ts` | `claimEditLock(id)`, `heartbeat(id)`, `takeOverLock(id)`, `releaseLock(id)`; beacon: `POST /api/lock/release` with the module id as body |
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

`src/components/editor/ModuleEditor.tsx` is a **working** basic editor: edit lock, 30 s heartbeat, beacon release, `localStorage` drafts (`pq:draft:{id}`), optimistic concurrency (`CONFLICT`), image upload with required alt text, live key-term preview, suggestions. Its toolbar, metadata JSON box and Key Terms list are placeholders. Replace them with real UI (shadcn/ui, dnd-kit), but keep:

- the extension list from `components/editor/extensions` (it matches the server whitelist),
- saving through `saveModuleContent` with the `updatedAt` you loaded,
- images inserted as `{type:"image", attrs:{path, alt, caption, width, height}}` (path, not URL).

Word import: `components/editor/DocxImport.tsx` + `lib/content/docx-import.ts`.

## Images

```ts
import { compressAndUpload } from "@/lib/images/compress";
const img = await compressAndUpload(file, "module" | "cover" | "avatar", moduleIdOrUserId);
// module/cover → store img.path in content / cover_path; avatar → call uploadAvatarPath(img.path)
```

Build URLs at render time with `moduleImageUrl(path)`.

## Scripts

`npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck` · `npm test` (unit tests) · `npm run test:db` (database security checks, no Docker needed) · `npm run db:push` · `npm run db:types`
