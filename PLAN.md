# Chinese speaking vocabulary app: plan

Draft of 27 December 2026. Waiting for Po's yes.

## Questions for you

Answer by number. "As suggested" is enough.

1. **Which Chinese?** Suggestion: Mandarin as spoken in mainland China, with simplified characters.
2. **Where will you use it first?** Suggestion: food, shopping and getting around come first, then small talk, then work.
3. **Do you want to read Chinese characters?** Suggestion: show them small beside every word and never test you on them. The main spelling is pinyin, the official way to write Chinese sounds in our alphabet.
4. **How many new words a day?** Suggestion: 5. A level then takes 10 days, and all 1,000 words take about 200 days.
5. **Can a Mandarin speaker listen to you for a few minutes per level?** Suggestion: yes, if you know one. The app can't tell you reliably whether a listener would understand you.

## The levels

The first version has 1,000 words in 20 levels of 50. Each level covers one kind of situation, so you can use it as soon as you finish it. Every level is open from the start, and you can take them in any order.

| Level | Subject | By the end you can |
| --- | --- | --- |
| 1 | First words | Say yes, no, want, where, how much, and "say it again" |
| 2 | Numbers, money and time | Understand a price, a time and a date |
| 3 | Food and drink | Order, refuse, and ask for less spicy |
| 4 | Getting around | Take a taxi or a train and ask the way |
| 5 | Shopping | Ask for a size or colour, and bargain |
| 6 | Meeting people | Say who you are and where you come from, and ask the same |
| 7 | Family and friends | Talk about the people in your life |
| 8 | Your day | Say what you do and when |
| 9 | Feelings | Say how you are and what you like or hate |
| 10 | Body and health | Tell a doctor or chemist what is wrong |
| 11 | Home and hotel | Check in, and report what is broken |
| 12 | Phone and internet | Ask for the wifi, send a message, pay by phone |
| 13 | Making plans | Invite, accept, refuse and change a time |
| 14 | Work | Say what your job is and get through a simple meeting |
| 15 | Weather and places | Talk about where you have been and what it was like |
| 16 | Describing | Describe a person or a thing you don't know the word for |
| 17 | Telling a story | Say what happened, in order |
| 18 | Free time | Talk about films, music, sport and games |
| 19 | When things go wrong | Complain, explain a problem and ask for help |
| 20 | Opinions | Say what you think and why |

Common words do most of the work. In a [count of words from Chinese film and TV subtitles](https://github.com/hermitdave/FrequencyWords), I worked out that the 50 most common make up about 42% of what is said, the top 1,000 about 75%, and the top 2,000 about 81%. Your levels will cover a little less than that, because they also include useful but rarer words such as "toilet".

After level 20, the next 1,000 words would go into levels 21 to 40. For comparison, China's official Chinese exam expects [1,000 words at its level 3 and 2,000 at level 4](https://studycli.org/hsk/the-new-hsk).

## How practice works

A day takes about 10 minutes, by my estimate:

1. **Hear 5 new words.** The sound plays before anything appears, then you say it aloud.
2. **Say older words.** The app shows the Thai and English, you say the Chinese, then you play the answer and compare.
3. **Listen the other way.** The app speaks, and you say what it meant. This prepares you for the reply you get.
4. **Tick your list.** You decide what you know. The app never ticks a word for you.

Each word has two ticks: **I can say it** and **I used it with a real person**. Words you find hard come back the next day, and easy ones come back after longer and longer gaps.

**What each word shows**

- The sound, at normal and slow speed
- Pinyin, with a hint in Thai letters underneath that you can turn off
- The meaning in Thai and in English
- The Chinese characters, small
- One short phrase built only from words you have already met

**Phrases in place of grammar.** Each level has about 10 patterns you fill in, such as 我要… (wǒ yào…, "I want…"). 厕所哪里 (cèsuǒ nǎlǐ, "toilet where") is not correct Chinese, but people will understand it. The app shows the correct form beside it, without marking you wrong.

**Tones for a Thai speaker.** Thai already uses tones to change meaning, so the app compares each Chinese tone with its nearest Thai one.

| Chinese tone | Nearest Thai tone | Watch out for |
| --- | --- | --- |
| 1, high and level | สามัญ (mid) | Thai speakers often say it too low |
| 2, rising | จัตวา (rising) | Rise straight away, without the small dip |
| 3, low | No exact match | Keep it low, and practise it by ear |
| 4, falling | โท (falling) | Make it short and sharp |

The first, second and fourth matches come from [a study of 30 Thai learners](https://so04.tci-thaijo.org/index.php/LEARN/article/download/286421/190984/1262806). The warnings come from [a comparison of Thai and Chinese tones](https://so05.tci-thaijo.org/index.php/SocialJournal2rmutto/article/download/273858/186611/1206163), except the advice on tone 3, which is mine.

## How it will be built

- **One web app** for phone and computer, added to the home screen like an ordinary app. It is free, works offline and updates itself.
- **Your ticks stay on your device.** There is no account. You can save a copy to a file and load it on another device.
- **The sound comes as recorded files inside the app.** A phone's built-in voice is less certain: on Android, the browser can [switch to an English voice](https://readium.org/speech/docs/WebSpeech.html) when the Chinese one isn't installed. I still have to find a Mandarin voice that is free to use this way.
- **Where words come from.** I choose them by situation, then check them against the subtitle count, the official exam list and the free dictionary [CC-CEDICT](https://cc-cedict.org/wiki/). The dictionary and the subtitle count ask for credit, and for anything adapted from them to be shared on the same terms. The Thai meanings are written for this app.

## What will not be built

- Handwriting or typing Chinese characters
- Grammar lessons and exams
- Accounts, adverts, payments, or reminders that nag
- A score for your pronunciation

## The biggest danger

You could tick 1,000 words on a screen and still not be understood, or not catch the answer. That is why the sound comes first, why listening is practised separately, and why the second tick needs a real person.

## Order of work

1. **You answer the questions above.**
2. **A clickable picture of the app**, for phone and computer, showing a new user, someone halfway, and a full review day. You say yes or change it.
3. **Level 1 working from start to finish**, live, with sound. You use it for a few days and say go.
4. **Levels 2 to 5**, then the rest in groups of five.
5. **Extras**, only if you ask for them.

## Level 1 in full

This is a draft of the first 50 words, so you can judge the choice. Of these, 39 are among the 500 most common words in the subtitle count. The other 11 are there because you will need them early. No Mandarin speaker has checked the list yet.

| No. | Say | Thai | English | Characters |
| --- | --- | --- | --- | --- |
| 1 | wǒ | ผม, ฉัน | I, me | 我 |
| 2 | nǐ | คุณ | you | 你 |
| 3 | tā | เขา | he, she | 他 / 她 |
| 4 | rén | คน | person | 人 |
| 5 | zhège | อันนี้ | this one | 这个 |
| 6 | nàge | อันนั้น | that one | 那个 |
| 7 | shénme | อะไร | what | 什么 |
| 8 | shéi | ใคร | who | 谁 |
| 9 | nǎlǐ | ที่ไหน | where | 哪里 |
| 10 | duōshao | เท่าไหร่ | how much, how many | 多少 |
| 11 | zěnme | ยังไง | how | 怎么 |
| 12 | shénme shíhou | เมื่อไหร่ | when | 什么时候 |
| 13 | shì | ใช่, คือ | yes, is | 是 |
| 14 | bù | ไม่ | no, not | 不 |
| 15 | yǒu | มี | have, there is | 有 |
| 16 | méiyǒu | ไม่มี | don't have, there isn't | 没有 |
| 17 | duì | ถูกต้อง | correct | 对 |
| 18 | hǎo | ดี, โอเค | good, OK | 好 |
| 19 | kěyǐ | ได้ | can, allowed | 可以 |
| 20 | nǐ hǎo | สวัสดี | hello | 你好 |
| 21 | xièxie | ขอบคุณ | thank you | 谢谢 |
| 22 | duìbuqǐ | ขอโทษ | sorry | 对不起 |
| 23 | méi guānxi | ไม่เป็นไร | it's all right | 没关系 |
| 24 | qǐng | เชิญ, กรุณา | please | 请 |
| 25 | zàijiàn | ลาก่อน | goodbye | 再见 |
| 26 | yào | เอา | want | 要 |
| 27 | xiǎng | อยาก | would like to | 想 |
| 28 | qù | ไป | go | 去 |
| 29 | lái | มา | come | 来 |
| 30 | chī | กิน | eat | 吃 |
| 31 | hē | ดื่ม | drink | 喝 |
| 32 | mǎi | ซื้อ | buy | 买 |
| 33 | kàn | ดู | look, watch | 看 |
| 34 | gěi | ให้ | give | 给 |
| 35 | shuō | พูด | speak, say | 说 |
| 36 | xǐhuan | ชอบ | like | 喜欢 |
| 37 | zhīdào | รู้ | know | 知道 |
| 38 | tīng bu dǒng | ฟังไม่เข้าใจ | I don't understand what I hear | 听不懂 |
| 39 | màn yìdiǎn | ช้าหน่อย | slower | 慢一点 |
| 40 | zài shuō yí biàn | พูดอีกที | say it again | 再说一遍 |
| 41 | bāng wǒ | ช่วยหน่อย | help me | 帮我 |
| 42 | děng yíxià | รอแป๊บนึง | wait a moment | 等一下 |
| 43 | shuǐ | น้ำ | water | 水 |
| 44 | fàn | ข้าว | rice, a meal | 饭 |
| 45 | cèsuǒ | ห้องน้ำ | toilet | 厕所 |
| 46 | qián | เงิน | money | 钱 |
| 47 | hěn | มาก | very | 很 |
| 48 | dà | ใหญ่ | big | 大 |
| 49 | xiǎo | เล็ก | small | 小 |
| 50 | tài guì le | แพงไป | too expensive | 太贵了 |
