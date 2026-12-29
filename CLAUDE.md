# Chinese speaking vocabulary app

A free web app that teaches spoken Chinese words to someone who knows Thai and English. Being understood comes before correct grammar.

- `PLAN.md` is the plan. Nothing in it is approved until `PROJECT-REPORT.md` says so.
- `data/level-01.csv` holds the draft words for level 1. The table in `PLAN.md` is copied from it, so change both.
- `data/level-02.csv` to `data/level-20.csv`, `data/travel-phrases.csv`, `data/travel-words.csv` and `data/examples.csv` are drafts too. No Mandarin speaker has checked any of them.
- `docs/` is the app. Its word, sound and font files are made by the scripts in `tools/`, so change `data/` and rebuild, never the made files.
- After changing `data/`: `python3 tools/build-words.py`, then `tools/make-recordings.py` for anything new. It takes its tones from the pinyin column, so correct pinyin matters there too. After changing anything in `docs/`: `python3 tools/build-offline.py`, or phones will not get the update.
- Before pushing: `node --test tools/test-logic.js` and `node tools/test-app.js`.
- `android/` is the Android app: the pages in `docs/` packed so it never needs the internet. It does not update itself. For a new version, raise the number in `android/version.txt`, build with `tools/build-apk.py` and push the file it puts in `docs/download/`, which is where people download it. The signing key is in the project's private files, never here.
- Ticks are saved under the Chinese text of the word. Changing that text in a lesson loses its ticks, unless `docs/store.js` moves them.
- This repository is public. Keep personal details out of it.

## Po's rules for every AI (updated 29 December 2026)

The full guide is `PO-WORKING-GUIDE.md` in the private repository `popo54321/central-working-memory-for-ai`. Read it first if you can open it. If you can't, these are the core rules. This project's own rules win where they differ.

- **Keep `PROJECT-REPORT.md` up to date** in the same pull request or push as the work: what was asked, added, changed, removed and kept, each decision with its reason, what was checked and what wasn't. Newest first. Never guess a reason.
- **Don't wait for permission on technical work.** Po gave it for every project on 29 December 2026: code, commit, pull, push, open and merge pull requests, build the Android APK, put the new version live and check it. "They should just do it right ahead instead of pause and wait for me." Fix failing tests before you merge. Talk to him about the design, the look, what gets built and how it works, and ask before anything that costs money, affects other people or can't be undone. If only he can do a step, finish the rest and put that step at the top of your last message. This replaces older notes here that say to wait for his word before merging or building.
- Po is he/him.
- Finish the whole job. Look things up before asking. Ask in one numbered list, each with your suggestion.
- Show a big design and wait for a yes. Do fixes and small changes straight away.
- Done means a new person can use it, live, on a phone and a computer. Say what you didn't check.
- Before designing or moving anything, read `DESIGN-PRINCIPLES.md` in the same repository. In short: what is used most stays whole and near the top; what people look for always shows; controls go by the thumb and beside what they change; the answer comes first; it looks like its subject, not like software; warm, soft light colours and no dark mode, unless people stare at it for a long time; a redesign loses no feature; a complex app is made shorter by arranging it, never by thinning it out.
- When one fault is found, look for every fault like it and add a test.
- Everyday words, no jargon on its own. British English, metric, no praise or filler.
- No secrets, emails, real money amounts, birth details or health details in the repository. No AI model names.
