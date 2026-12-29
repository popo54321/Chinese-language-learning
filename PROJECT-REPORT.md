# Project report: Chinese speaking vocabulary app

Everything that has happened in this project: what was asked, decided, added, changed, removed and kept. Newest first.
**Every pull request or push updates this file.** Never guess a reason: write "reason not recorded".

## Where it stands now
29 December 2026: there is also an Android app that never uses the internet, to download from https://popo54321.github.io/Chinese-language-learning/download/speak-chinese.apk. The app is finished and live at https://popo54321.github.io/Chinese-language-learning/. It has the offline dictionary, ten groups by situation, all 20 levels (1,000 words, each with an example phrase), daily practice and recorded sound. Every push to the branch updates it. No Mandarin speaker has checked the words or the voice.

## Latest changes

### 2026-12-29: Technical work never waits for Po

- **Asked for (Po):** AIs should do the coding, merging, building and other production work "right ahead instead of pause and wait for me". He asked for this rule in every project.
- **Changed:** the block "Po's rules for every AI" in `CLAUDE.md` and `AGENTS.md` is now the newest shared version. It adds this standing permission and a short summary of his design rules.
- **Kept:** the app and this project's own rules. Money, other people and anything that can't be undone still need his yes.
- **Checked:** only those two files and this report changed.

### 2026-12-29: Android app that works with no internet (pull request 1)
- **Asked for:** "build Android installation APK for me so that I can basically just install the whole thing into my damn phone without needing to use the web or internet." The worry is the website being blocked inside China.
- **Added:** `android/`, a small Android app around the pages in `docs/`, with all words, recordings and fonts inside. `tools/build-apk.py` builds it. `tools/test-android.js` uses it on emulated phones with the internet off, and `.github/workflows/android.yml` runs that on every pull request that changes the app. One more run-through in `tools/test-app.js`.
- **Changed:** inside the Android app, Settings says everything is inside and explains how to bring ticks from the web version. Saving a copy opens the phone's own "save" window. Words without a recording use the phone's own Chinese voice, if it has one. The web version looks and works as before.
- **Removed, and why:** nothing.
- **Kept as it was:** the web version, the look, all words and recordings.
- **Decisions:** the app has no internet permission, so Android itself stops it going online. The price is that it can't update itself: a new version is installed over the old one and the ticks stay. The file is on the app's website, always at the same address, because this session could not make a GitHub release. The signing key is kept outside this repository, because the repository is public. Phones only accept updates signed with that key.
- **Checked:** the app on emulated phones with Android 11, 14 and 16 and the internet switched off: it opens, finds words in Thai and English, plays a recording to its end, opens level 20, goes back with the back button, saves a copy, loads a copy like the web version's without losing ticks, and keeps ticks after closing and after an update. Pictures of the screens were looked at. On Android 11 the phone's own file list did not answer the test's taps, so there the file was chosen with the keyboard; whether a finger works on a real Android 11 phone is not known. 87 tests of the words, saving, practice and search, and 11 browser run-throughs of the pages. The published file holds the same pages as the tested one
- **Not checked:** the Android app on a real phone; installing it inside China; the phone's own Chinese voice for words without a recording.
- **Next:** Po installs it before travelling and moves his ticks over.

### 2026-12-27: Levels 3 to 20 (pushed without a pull request, as there is no main branch yet)
- **Asked for:** "Oh no, I like it. Complete all the whole level. Just finish the app." The first part is about the Play buttons.
- **Added:** 900 words with Thai, English, pinyin and an example phrase each, in `data/level-03.csv` to `data/level-20.csv` and `data/examples.csv`. 1,457 recordings, so every lesson word and example has a Play button that works. Tests that there are twenty levels of fifty with no word twice, that the pinyin has one syllable for each character, and that all twenty level pages lay out properly on a phone.
- **Changed:** English search now also uses the big dictionary's other meanings for the app's own words, so "subway", "pants" and "elevator" find the lesson word first. The recording script takes its tones from the written pinyin. Before, the voice software guessed them, and 79 of the new recordings would not have matched the pinyin. The first visit now downloads about 26 MB, of which 17 MB is sound.
- **Removed, and why:** nothing.
- **Kept as it was:** levels 1 and 2 and their recordings, the Play buttons, and ticks already made. The note for a level without words stays in the code but no longer shows.
- **Decisions:** all levels at once and not in groups of five, because Po asked for the whole app to be finished.
- **Checked:** pinyin against a second pronunciation list, with every difference looked at. Speech recognition heard the right syllables in the recordings, except 对啊 inside one phrase, which it hears as 对呀, and 画画, which it recognises only inside a sentence. 87 tests of the words, saving, practice and search, and ten browser run-throughs on phone and computer sizes. · **Not checked:** the words, phrases and recorded tones by a Mandarin speaker, the Thai by Po, a real phone, loading from inside China.
- **Next:** nothing is planned. Corrections as Po finds them.

### 2026-12-27: Listening taken out of practice (pushed without a pull request, as there is no main branch yet)
- **Asked for:** "scrap out the listening part, because I don't think that's gonna help that much with how not that good your Chinese voice is."
- **Added:** two tests: the voice plays only when asked, and words met one day but not asked come back.
- **Changed:** a new word opens straight on the Thai letters, pinyin and meaning. "Just 10 to repeat" now means ten words to say.
- **Fixed:** a new word that was opened but not practised the same day was never asked again. It now comes back the next day.
- **Removed, and why:** the "Understand it" part, the lantern step for new words, and the voice playing by itself when an answer is shown. Po finds the computer voice not good enough to learn from.
- **Kept as it was:** the Play buttons, until Po says whether they go too. Saved answers from the listening part stay in the saved data and are not used.
- **Decisions:** see the table below.
- **Checked:** the tests of saving, practice, search and sounds, and all ten browser run-throughs. · **Not checked:** a real phone.
- **Next:** Po's answer about the Play buttons.

### 2026-12-27: The sound in Thai letters, everywhere and always (pushed without a pull request, as there is no main branch yet)
- **Asked for:** "It should always turn on, because this is for teaching Thai people who can speak Thai and English to learn Chinese. And also in dictionary, why is off? It should be on." Then: "It should be in everything, okay?"
- **Added:** `docs/thai-sound.js`, which works out the Thai letters from the pinyin. Every place that shows pinyin now shows them: lessons, situations, search results, word cards, example phrases, notes and the "Show it to someone" screen. The browser tests fail if any is missing.
- **Changed:** all words now follow one set of rules, with a hyphen between syllables. Six of the 100 lesson words read slightly differently from the hand-written hints, for example 看 was คั่น and is now ค่าน.
- **Removed, and why:** the on/off switch in Settings, because Po wants it always on. The `thai_sound` column in the level lists, because the rules replace it.
- **Kept as it was:** the rest of each screen.
- **Decisions:** see the table below.
- **Checked:** 67 tests of saving, practice, search and sounds, and all ten browser run-throughs. The rules give a sound for all but about 40 of the 115,686 dictionary entries. 27 of those have no pronunciation in the dictionary at all. · **Not checked:** the Thai spellings by Po, a real phone.
- **Next:** Po uses it for a few days and reports odd spellings.

### 2026-12-27: A saving bar (pushed without a pull request, as there is no main branch yet)
- **Asked for:** 'Stay online until its Settings says "Everything is saved on this device" Can you make saving bar? Make people knows'
- **Added:** a bar at the top of every page on the first visit, showing how much of the app is saved. It turns green and says "Finished" until OK is tapped. If saving stops it says so and offers "Try again", and it carries on by itself when the internet returns. The same bar is in Settings. A browser that can't save the app now says so. Three new run-throughs in `tools/test-app.js`.
- **Changed:** if the first download fails completely, "Try again" now restarts all of it. Before, only the dictionary and sound were tried again.
- **Removed, and why:** nothing.
- **Kept as it was:** updates still download quietly, without a bar.
- **Decisions:** none beyond the request.
- **Checked:** 46 tests of saving, practice and search, and ten browser run-throughs, including a slow connection at 360 and 1280 pixels wide. The website answers and serves the app's first page. · **Not checked:** the whole app on the live website, a real phone, loading from inside China.
- **Next:** Po opens the live page on his phone, uses it for a few days, then levels 3 to 5.

### 2026-12-27: The real app (pushed without a pull request, as there is no main branch yet)
- **Asked for:** "Yes build". Then: "I don't have probelm with chinese tone since I'm Thai native."
- **Added:** `docs/`, the app itself. The dictionary has 115,686 Chinese words with English, and 16,722 Thai search words. 390 everyday words were written in `data/travel-words.csv` and an example phrase for each of the 100 lesson words in `data/examples.csv`. 631 recordings. Daily practice with repeats, both ticks, words added from the dictionary, a copy to save or load, use without internet, and updates that arrive by themselves. Scripts to rebuild every made file, and two sets of tests.
- **Changed:** two groups were added beside the eight situations: time and numbers, and useful words. Level 2 is in as well, because its words were ready. The letters ǐ ǒ ǖ ǘ ǚ ǜ were drawn into the font, which lacked them. On the first day reading characters is off and offered with one tap.
- **Removed, and why:** the tone drawings, the tone descriptions and the tone table in the plan, because Po is a native Thai speaker and has no problem with tones.
- **Kept as it was:** the approved look, the words of levels 1 and 2, the 48 travel phrases, and the sample in `sample/`.
- **Decisions:** see the table below.
- **Checked:** 46 tests of saving, practice and search. Seven run-throughs in a browser at 412, 360, 700 and 1280 pixels wide: a phone tour, a whole day and the next, no internet, a download cut off, an update and a half-finished update, a copy moved to another device, and the computer layout. Speech recognition heard the right syllables in the recordings. · **Not checked:** the live page; a real phone; iPhone; loading from inside China; the Chinese and the tones of the recordings by a Mandarin speaker; the Thai by Po.
- **Next:** switch on GitHub Pages, check the live page, and Po uses it for a few days. Then levels 3 to 5.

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
| 2026-12-29 | An Android app to install, with everything inside | Po | The website may be blocked inside China | Project chat | Yes |
| 2026-12-27 | Mandarin, for family and travel, day-to-day only | Po | "no business, just enough for day to day first" | Project chat | Yes |
| 2026-12-27 | Reading characters is optional, after speaking | Po | "speaking first" | Project chat | Yes |
| 2026-12-27 | 5 new words a day | Po | Reason not recorded | Project chat | Yes |
| 2026-12-27 | The app opens as a dictionary, also sorted by situation | Po | To use it immediately while travelling | Project chat | Yes |
| 2026-12-27 | The look is approved and the app is to be built | Po | Reason not recorded | Project chat | Yes |
| 2026-12-27 | Tones are not taught or drilled | Po | "I'm Thai native" | Project chat | Yes |
| 2026-12-27 | The sound in Thai letters is always shown, everywhere, with no switch | Po | "this is for teaching Thai people who can speak Thai and English to learn Chinese" | Project chat | Yes |
| 2026-12-27 | The Play buttons stay | Po | "I like it" | Project chat | Yes |
| 2026-12-27 | Levels 3 to 20 all at once | Po | "Just finish the app" | Project chat | Yes |
| 2026-12-27 | No listening practice | Po | The computer voice is not good enough | Project chat | Yes |

## Removed or reverted
| What | When | Why | Source |
|---|---|---|---|
| Work level | 2026-12-27 | No business words for now | Project chat |
| Tone drawings, tone descriptions and the tone table in the plan | 2026-12-27 | Po has no problem with tones | Project chat |
| On/off switch for the Thai sound hint | 2026-12-27 | Po wants it always on | Project chat |
| Listening practice ("Understand it", the lantern step, automatic voice) | 2026-12-27 | The computer voice is not good enough | Project chat |
