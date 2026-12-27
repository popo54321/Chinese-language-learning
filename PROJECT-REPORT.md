# Project report: Chinese speaking vocabulary app

Everything that has happened in this project: what was asked, decided, added, changed, removed and kept. Newest first.
**Every pull request or push updates this file.** Never guess a reason: write "reason not recorded".

## Where it stands now
27 December 2026: the plan's questions are answered. Drafts of levels 1 and 2 and 48 travel phrases exist, with a clickable picture of the app. The picture is now also an ordinary web page with recorded sound, in `sample/`. It is waiting for Po's yes. The real app has not been built.

## Latest changes

### 2026-12-27: The sample as an ordinary web page (pushed without a pull request, as there is no main branch yet)
- **Asked for:** "Hard to look make it html plz"
- **Added:** `sample/`, one page that fills a phone screen and has its own layout on a computer; 166 recordings of the words and phrases; `tools/check-sample.js`, which taps through the page.
- **Changed:** sound comes from recordings in the page, because the voice built into the browser is missing inside many Android apps. Settings can show the sample as a first day, after 15 days, or after a week away.
- **Removed, and why:** nothing. The earlier design is still there.
- **Kept as it was:** the look, the words and the way each screen works.
- **Decisions:** the web page replaces the design canvas for reviews, because Po found the canvas hard to look at.
- **Checked:** the page in a browser at phone and computer size; each recording by speech recognition, which heard the right syllables but does not judge tones. · **Not checked:** the recordings by a person; the page on a real phone.
- **Next:** Po approves or changes the look, then the dictionary and level 1 are built.

### 2026-12-27: Answers, travel dictionary and the look (pushed without a pull request, as there is no main branch yet)
- **Asked for:** day-to-day Mandarin for family and travel, no business words, reading as an optional extra. "I want it to be able to open it and then I use it as dictionary immediately while I travel." "And dictionary by situation got it?"
- **Added:** level 2 (family and being a guest), 48 travel phrases in eight situations, a Thai sound hint for each lesson word, the dictionary section of the plan, and a clickable picture kept outside this repository.
- **Changed:** the order of the levels, so family is level 2. The app opens on the dictionary.
- **Removed, and why:** the Work level, because Po wants no business words for now. Festivals and visits took its place.
- **Kept as it was:** the 50 words of level 1, 20 levels of 50, sound first, two ticks for each word.
- **Decisions:** see the table below.
- **Checked:** pinyin against the pypinyin tool; every main button of the picture in a browser at phone and computer size. · **Not checked:** the Chinese by a Mandarin speaker; the Thai by Po; the picture on a real phone; loading from inside China.
- **Next:** Po approves or changes the look, then the dictionary and level 1 are built.

### 2026-12-27: First plan (pushed without a pull request, as the repository was empty)
- **Asked for:** a plan for a web app and vocabulary checklist, in many levels, for someone fluent in Thai and English who wants to speak Chinese. "Grammar is not that important since I am brave enough to speak with wrong Grammar as long as chinese listeners understand me."
- **Added:** `PLAN.md`, 50 draft words in `data/level-01.csv`, the instruction files and this report.
- **Changed:** nothing, first entry.
- **Removed, and why:** nothing.
- **Kept as it was:** nothing to keep.
- **Decisions:** none by Po yet. Proposed: 20 levels of 50 words, sound first, every level open, no accounts.
- **Checked:** the pinyin of level 1 against the pypinyin tool (the only differences were unstressed syllables, spacing and one accepted second reading); how common the words are against a film and TV subtitle count. · **Not checked:** the list by a Mandarin speaker; the Thai wording by Po; a free Mandarin voice.
- **Next:** Po answers the questions, then a clickable picture of the app.

## Decisions
| Date | Decision | Who | Why | Source | Still in force? |
|---|---|---|---|---|---|
| 2026-12-27 | Mandarin, for family and travel, day-to-day only | Po | "no business, just enough for day to day first" | Project chat | Yes |
| 2026-12-27 | Reading characters is optional, after speaking | Po | "speaking first" | Project chat | Yes |
| 2026-12-27 | 5 new words a day | Po | Reason not recorded | Project chat | Yes |
| 2026-12-27 | The app opens as a dictionary, also sorted by situation | Po | To use it immediately while travelling | Project chat | Yes |

## Removed or reverted
| What | When | Why | Source |
|---|---|---|---|
| Work level | 2026-12-27 | No business words for now | Project chat |
