# PSY E4 default modules

The ten Recruitment and Selection modules (Psychology Elective 4, Dr. Romel De Guia) that every
fresh database starts with. They are for 4th-year students and are labeled
*Industrial/Organizational Psychology → Recruitment and Selection*.

| Week | Module | Exam period |
| --- | --- | --- |
| 1 | Recruitment and Placement under DOLE | Prelims |
| 2 | History and Evolution of Recruitment and Employee Selection | Prelims |
| 3 | Philippine Legal, Ethical, and DOLE-Related Framework for Recruitment | Prelims |
| 4 | Who Gets Hired? Psychological Theories of Employee Selection | Midterms |
| 5 | Workforce Planning, Job Analysis and Competency Profiling | Midterms |
| 6 | Recruitment Strategy and Sourcing | Midterms |
| 7 | Foundations and Advanced Interviewing Techniques | Finals |
| 8 | Psychometrics and Psychological Assessment in Employee Selection | Finals |
| 9 | Integrated Applicant Profiling, Selection and Employee Development | Finals |
| 10 | Modern Recruitment, Technology, Ethics and Externship Preparation | Finals |

Each module has its full slide content as sections, pictures from the slides, glossary terms
with definitions, bold key terms, 20+ manual questions (multiple choice, identification,
true/false) and flashcards. One Timed Challenge covering every module is seeded too.

## Files

- `modules/week-NN.mjs`: one file per module (the source of truth).
- `images/`: the pictures, stored at the exact Storage paths the modules use, plus
  `manifest.json` (width and height of each picture).
- `../seed.sql`: GENERATED from the module files. Never edit it by hand.

## Editing a module

1. Edit `modules/week-NN.mjs`. Section bodies use a small Markdown subset:
   `## heading`, `### heading`, `- bullet` / `1. numbered` (indent 2 spaces to nest),
   `> quote`, `---` divider, `**bold**` (becomes a key term), `*italic*`, and
   `![alt text](imageKey "caption")` where `imageKey` is an entry of the module's `images`.
   Use `*Label:*` (italics) for labels so they do not become key terms.
2. `glossary` entries need the term to appear in the given section (`section` is 1-based).
3. Run `npm run db:seed` (rebuilds `seed.sql`) and `npx vitest run src/lib/content/seed-modules.test.ts`
   (checks everything against the app's own content and form rules), then `npm run test:db`.
4. Run `npm run db:bundle` and run `supabase/.bundle/setup.sql` in the SQL Editor (see `SETUP.md` in the repository root).

Re-running `setup.sql` never overwrites a module that already exists (admins' edits are kept).
To push changed defaults to a live database, run `supabase/wipe-content.sql` (wipes all content,
keeps users) and then `setup.sql`, which loads the defaults again.

**Order under "Newest":** the modules are published in one transaction, so `seed.sql` spaces their
`published_at` one minute apart by week: Week 10 is listed first and Week 1 last. Only rows still
carrying the untouched seed date change, so re-runs and modules an admin republished keep theirs.

## Pictures

The pictures are flat illustrations in the default Forest theme palette (generated in Canva, with
labels set in Inter). Covers are 1600×400 (4:1) banners: the module card shows its cover in a 4:1
frame, so the whole design is visible at every screen width. Keep the top-left corner clear for
the card's book icon. (The `page`/`rect`
values in each module's `images` refer to the original slide crops and are no longer used for
these pictures.) To load them into a Supabase project,
run `npm run db:images` once (needs `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`). Adding a
picture means adding it to `images` in the module file, saving the file under
`images/<path>` (the path is printed by `node scripts/build-seed.mjs --spec out.json`) with its
size in `manifest.json`, then running `npm run db:images` again. Each successful run also sets
`MODULE_IMAGE_VERSION` in `src/lib/images/url.ts` to the upload time; commit it and deploy so
devices drop their cached copies (pictures are cached for a year).
