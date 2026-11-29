# FSP MedTrainer — version 0.1 (Part 1)

A mobile-first, static FSP study website. No npm dependencies, accounts, build process or backend. This is the first of five planned phases, not the finished PWA.

## Run on your computer

Extract the ZIP. Open a terminal in the folder containing `index.html`, then run `python -m http.server 8000` (on Windows, `py -m http.server 8000` is another option). Open http://localhost:8000. Do not double-click index.html: local file URLs usually block JSON fetches.

## Run on your phone via GitHub Pages

1. Sign in at github.com and create a repository named `fsp-medtrainer`. Choose public for free GitHub Pages; **only upload material you have the right to publish**.
2. Use Add file > Upload files; upload the extracted project contents, including the `data` directory, into the repository root (not the ZIP and not an extra enclosing folder).
3. Commit changes. Open Settings > Pages. Select Deploy from a branch, main, / (root), then Save.
4. Open the published URL in your phone browser. GitHub shows the actual URL in Settings > Pages. Part 1 works online; installable offline behavior comes in Part 5.

## Included now
- Mobile layout, three department cards, read-only multilingual term library, search, theme selection and durable local settings.
- JSON loader validates required fields, skips invalid/duplicate records and displays warnings if files cannot be loaded.
- Progress skeleton under `fsp_progress_v1`, keyed by stable term IDs; per-term box, due date, star, wrong count; scores, activity, streak and settings slots; day boundary at 04:00 local time. No learning mode changes progress yet. Progress counts treat Box 2+ as known, a provisional design decision.
- 30 editorial sample terms: Neurologie, Augenheilkunde, Orthopädie. The neuro German terms are based on the user's pasted text. Neuro priority flags reflect its asterisks; the remaining flags are placeholders, not a verified PDF extraction. Page numbers for non-neuro examples are null. Arabic/English and examples are added editorially. Replace samples with verified department data before publishing. Retain the same IDs for the same entries if you want to preserve later progress.

## Adding departments
Create a JSON array in `data/<department>.json`, matching the existing sample objects. Add the file name, displayed name and optional icon to the `departments` array in `data/index.json`. Each term ID must be globally unique and stable. The app will load it automatically. All file paths are relative.

## Roadmap
1. Data loading, safe storage, base layout (this release).
2. Home layers, filters, flashcards, swipe and Leitner review.
3. MCQ, typing and matching.
4. Listening, daily review, comparison cards, complete search and stats.
5. All settings, backup/import, manifest/service worker, offline, icons, accessibility and final test checklist.

The Pschyrembel verification credit from the specification is not displayed as a factual claim: that verification has not been performed. Add appropriate credits only after checking provenance and permissions.

## Test checklist for Part 1
- Start the server and verify three departments and 30 terms appear.
- Open Neurologie; search for `Gehirn` or `المخ`; verify Arabic is right-to-left.
- Change the theme, reload and verify persistence.
- Temporarily rename a JSON file and reload; the other departments should still load with a warning. Restore the file afterward.
- Optional: run `node tests/storage.test.cjs` to check storage and sample integrity. No npm install is required.
- Test on a phone. Flashcards, offline/airplane mode and installability are not implemented yet.
