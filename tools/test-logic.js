// Checks saving, the daily practice rules and the search. Run: node tools/test-logic.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { Store, KEY, today } = require('../docs/store.js');
const { Search } = require('../docs/search.js');
const DATA = path.join(__dirname, '..', 'docs', 'data');
const words = JSON.parse(fs.readFileSync(path.join(DATA, 'words.json'), 'utf8'));
const LESSONS = Array.from({ length: 30 }, (_, i) => ['w' + (i + 1), i < 15 ? 1 : 2]);

function setup(start = {}) {
  const kept = { ...start }, clock = { now: new Date(2026, 0, 31, 22, 0) };
  const box = { getItem: (k) => (k in kept ? kept[k] : null), setItem: (k, v) => { kept[k] = String(v); } };
  return { kept, clock, box, store: new Store(box, LESSONS, () => clock.now), later: (days) => { clock.now = new Date(2026, 0, 31 + days, 9, 0); } };
}
const learn = (s, id, easy = true) => { s.seen(id); s.grade(id, 'say', easy); s.grade(id, 'read', easy); };

test('first day: five new words, the same five all day', () => {
  const { store } = setup();
  assert.deepEqual(store.startDay().day.fresh, ['w1', 'w2', 'w3', 'w4', 'w5']);
  store.seen('w1');
  const d = store.startDay();
  assert.deepEqual(store.queue(d, 'new'), ['w2', 'w3', 'w4', 'w5']);
  assert.equal(store.queue(d, 'say').length, 5);
});
test('the app never ticks a word itself', () => {
  const { store } = setup();
  store.startDay();
  learn(store, 'w1');
  assert.equal(store.read().words.w1.say, undefined);
  assert.deepEqual(store.counts(store.read()), { say: 0, used: 0 });
});
test('Hard comes back tomorrow, Easy after growing gaps', () => {
  const t = setup();
  t.store.startDay();
  learn(t.store, 'w1'); learn(t.store, 'w2', false);
  assert.ok(!t.store.queue(t.store.read(), 'say').includes('w2'));
  t.later(1);
  assert.deepEqual(t.store.queue(t.store.startDay(), 'say').slice(0, 2), ['w1', 'w2']);
  t.store.grade('w1', 'say', true, t.store.read().words.w1['q-say']);
  t.later(3);
  assert.ok(!t.store.queue(t.store.startDay(), 'say').includes('w1'));
  t.later(4);
  assert.ok(t.store.queue(t.store.startDay(), 'say').includes('w1'));
});
test('changing an answer counts once', () => {
  const { store } = setup();
  store.startDay();
  store.grade('w1', 'say', true, null);
  store.grade('w1', 'say', false, null, true);
  assert.equal(store.read().words.w1['q-say'].step, -1);
  assert.equal(store.read().day.did.say, 1);
});
test('a word ticked by hand is not taught as new', () => {
  const { store } = setup();
  store.flip('w2', 'say');
  assert.deepEqual(store.startDay().day.fresh, ['w1', 'w3', 'w4', 'w5', 'w6']);
});
test('words not opened yesterday are offered again today', () => {
  const t = setup();
  t.store.startDay(); t.store.seen('w1');
  t.later(1);
  assert.deepEqual(t.store.startDay().day.fresh, ['w2', 'w3', 'w4', 'w5', 'w6']);
});
test('changing words a day keeps the ones already opened', () => {
  const { store } = setup();
  store.startDay(); store.seen('w1');
  store.set('per', 3);
  assert.deepEqual(store.startDay(true).day.fresh, ['w1', 'w2', 'w3']);
  store.set('level', 2);
  assert.deepEqual(store.startDay(true).day.fresh, ['w1', 'w16', 'w17']);
});
test('five more words on the same day', () => {
  const { store } = setup();
  for (const id of store.startDay().day.fresh) store.seen(id);
  assert.equal(store.queue(store.moreToday(), 'new').length, 5);
});
test('an added word comes first, and can be taken out', () => {
  const { store } = setup();
  store.addMine('象 xiàng', { zh: '象', py: 'xiàng', en: 'elephant' });
  assert.equal(store.startDay().day.fresh[0], '象 xiàng');
  store.addMine('象 xiàng');
  assert.ok(!store.startDay(true).day.fresh.includes('象 xiàng'));
});
test('after a break: just ten, and the rest are kept', () => {
  const t = setup();
  t.store.set('per', 10); t.store.startDay();
  for (let i = 1; i <= 30; i++) learn(t.store, 'w' + i);
  t.later(9);
  t.store.startDay();
  let d = t.store.change((x) => { x.day.short = true; });
  assert.equal(t.store.queue(d, 'say').length, 10);
  const id = t.store.queue(d, 'say')[0];
  t.store.grade(id, 'say', true, d.words[id]['q-say']);
  assert.equal(t.store.queue(t.store.read(), 'say').length, 9);
  d = t.store.change((x) => { x.day.short = false; });
  assert.equal(t.store.queue(d, 'say').length, 29);
});
test('two open tabs do not undo each other', () => {
  const t = setup(), other = new Store(t.box, LESSONS, () => t.clock.now);
  t.store.flip('w1', 'say'); other.flip('w2', 'say'); t.store.set('read', true); other.flip('w3', 'used');
  const d = t.store.read();
  assert.ok(d.words.w1.say && d.words.w2.say && d.words.w3.used && d.set.read === true);
});
test('fields this version does not know are kept', () => {
  const { store } = setup({ [KEY]: JSON.stringify({ v: 9, future: 1, words: { w1: { say: 1, star: 2 } }, set: { colour: 'x' } }) });
  store.flip('w1', 'used');
  const d = store.read();
  assert.equal(d.future, 1); assert.equal(d.words.w1.star, 2); assert.equal(d.set.colour, 'x'); assert.equal(d.set.per, 5);
});
test('new words met one day but not asked are asked the next day', () => {
  const t = setup();
  t.store.startDay(); t.store.seen('w1'); t.store.seen('w2');
  t.later(1);
  assert.deepEqual(t.store.queue(t.store.startDay(), 'say').slice(0, 2), ['w1', 'w2']);
  t.later(20);
  assert.ok(t.store.queue(t.store.startDay(), 'say').includes('w1'));
  assert.ok(!t.store.queue(t.store.read(), 'read').includes('w1'));
});
test('answers from the removed listening part are kept', () => {
  const { store } = setup({ [KEY]: JSON.stringify({ words: { w1: { seen: 1, 'q-hear': { step: 2, due: 1 } } } }) });
  const d = store.startDay();
  assert.deepEqual(d.words.w1['q-hear'], { step: 2, due: 1 });
  assert.equal(store.queue(d, 'say')[0], 'w1');
});
test('damaged saved text is set aside, not lost', () => {
  const t = setup({ [KEY]: '{"words": {"w1"' });
  t.store.startDay(); t.store.flip('w2', 'say');
  assert.equal(t.kept[KEY + '-damaged'], '{"words": {"w1"');
  assert.ok(t.store.read().words.w2.say);
});
test('storage switched off: works until closed, and says so', () => {
  const store = new Store({ getItem() { throw 0; }, setItem() { throw 0; } }, LESSONS);
  store.startDay(); store.flip('w1', 'say');
  assert.ok(store.read().words.w1.say); assert.equal(store.failed, true);
});
test('a full device does not lose what is on screen', () => {
  const t = setup();
  t.store.flip('w1', 'say');
  t.box.setItem = () => { throw new Error('full'); };
  t.store.flip('w2', 'say');
  assert.ok(t.store.failed);
});
test('a saved copy adds to what is here', () => {
  const a = setup(), b = setup();
  a.store.flip('w1', 'say'); a.store.startDay(); a.store.grade('w1', 'say', true, { step: 3 });
  b.store.flip('w2', 'used');
  b.store.copyIn(a.store.copyOut());
  const d = b.store.read();
  assert.ok(d.words.w1.say && d.words.w2.used && d.words.w1['q-say'].step === 4);
  for (const bad of ['', '{}', '[]', '{"app":"other","data":{}}', 'null']) assert.throws(() => b.store.copyIn(bad));
  assert.ok(b.store.read().words.w2.used);
});
test('days follow the local clock', () => {
  assert.equal(today(new Date(2026, 1, 1, 0, 1)) - today(new Date(2026, 0, 31, 23, 59)), 1);
});

/* ---- the sound in Thai letters ---- */
const { thaiSound, syllables } = require('../docs/thai-sound.js');
const SOUNDS = { 'nǐ hǎo': 'หนี ห่าว', wǒ: 'หว่อ', xièxie: 'เซี่ย-เซียะ', 'qù huǒchēzhàn': 'ชวี่ หั่ว-เชอ-จ้าน', 'yǒu càidān ma': 'โหย่ว ไช่-ตาน มะ', shì: 'ซื่อ', chī: 'ชือ', lái: 'ไหล',
  māma: 'มา-มะ', bàba: 'ป้า-ปะ', xué: 'เสวีย', "nǚ'ér": 'หนวี่-เอ๋อร์', nǎr: 'หน่าร์', xīnán: 'ซี-หนาน', dàngāo: 'ต้าน-เกา', fāngàn: 'ฟาน-ก้าน', "kě'ài": 'เข่อ-อ้าย', Kgē: 'K-เกอ', 'hǎo, wǒ': 'ห่าว, หว่อ', xx: '' };
for (const [py, want] of Object.entries(SOUNDS)) test('Thai sound: ' + py, () => assert.equal(thaiSound(py), want));
test('every word, phrase and dictionary entry has its sound in Thai letters', () => {
  for (const c of words.cards) for (const py of [c.py, ...(c.ex ? [c.ex[1]] : [])]) assert.match(thaiSound(py), /^[\u0e01-\u0e4e ,-]+$/, py);
  let missing = 0, odd = 0;
  for (const line of fs.readFileSync(path.join(DATA, 'dictionary.txt'), 'utf8').split('\n')) {
    const [zh, py] = line.split('\t');
    if (!py || py === 'xx') continue; // xx: the dictionary itself gives no sound
    if (!thaiSound(py)) missing++;
    if (/^[\u3400-\u9fff]+$/.test(zh) && !zh.endsWith('儿') && syllables(py).length !== zh.length) odd++;
  }
  assert.ok(missing <= 20 && odd <= 20, missing + ' missing, ' + odd + ' with the wrong number of syllables');
});

/* ---- the words themselves ---- */
const sound = JSON.parse(fs.readFileSync(path.join(DATA, 'sound.json'), 'utf8'));
test('every card and example has a recording', () => {
  const size = fs.statSync(path.join(DATA, 'sound.bin')).size;
  for (const c of words.cards) for (const zh of [c.zh.split(' / ')[0], ...(c.ex ? [c.ex[0]] : [])]) {
    assert.ok(sound[zh], zh);
    assert.ok(sound[zh][1] > 1500 && sound[zh][0] + sound[zh][1] <= size, zh);
  }
});
test('every card is complete', () => {
  for (const c of words.cards) {
    for (const k of ['zh', 'py', 'th', 'en']) assert.ok(c[k] && c[k].trim() === c[k], JSON.stringify(c));
    if (c.level) assert.ok(c.ex && c.group, c.zh);
    assert.match(c.th, /^[\u0e00-\u0e7f ,()?!.\d/-]+$/, c.zh);
    assert.doesNotMatch(c.py, /[0-9\u4e00-\u9fff]/, c.zh);
  }
});

test('twenty levels of fifty words, none twice', () => {
  const by = {}, seen = new Set();
  for (const c of words.cards) { if (!c.level) continue; by[c.level] = (by[c.level] || 0) + 1; assert.ok(!seen.has(c.zh), c.zh); seen.add(c.zh); }
  assert.deepEqual(by, Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, 50])));
});
test('the pinyin has one syllable for each character', () => {
  const fits = (zh, py) => assert.equal(syllables(py.replace(/[^\p{L}\p{M}' ]/gu, ' ').trim()).length, zh.replace(/[^\u4e00-\u9fff]/g, '').length, zh + ' ' + py);
  for (const c of words.cards) { if (!c.zh.includes('/')) fits(c.zh, c.py); if (c.ex) fits(c.ex[0], c.ex[1]); }
});

const search = new Search(words.cards);
const lines = fs.readFileSync(path.join(DATA, 'dictionary.txt'), 'utf8').split('\n');
search.addRows(lines, 0, lines.length);
search.addThai(fs.readFileSync(path.join(DATA, 'thai.txt'), 'utf8'));
const FIRST = { toilet: '厕所', 'ห้องน้ำ': '厕所', cesuo: '厕所', 'cè suǒ': '厕所', ce4suo3: '厕所', 厕所: '厕所', 'Where is the toilet?': '厕所', 'ห้องน้ำอยู่ไหน': '厕所',
  hospital: '医院', 'โรงพยาบาล': '医院', umbrella: '雨伞', water: '水', 'น้ำ': '水', 'thank you': '谢谢', 'ขอบคุณ': '谢谢', nihao: '你好', 'พาสปอร์ต': '护照', 'ปวดหัว': '头疼', 'กาแฟ': '咖啡',
  museum: '博物馆', dentist: '牙医', 'พิพิธภัณฑ์': '博物馆', 'ภูเขา': '山', 大象: '大象', 'ที่ชาร์จ': '充电器', tired: '累', 'happy new year': '新年快乐', police: '警察', 'ยาแก้ปวด': '止痛药', subway: '地铁', cellphone: '手机', pants: '裤子', elevator: '电梯', pharmacy: '药店', movie: '电影', soccer: '足球', candy: '糖', drugstore: '药店', trash: '垃圾', restroom: '厕所', bathroom: '浴室', airplane: '飞机' };
for (const [q, want] of Object.entries(FIRST)) test('search: ' + q, () => assert.equal(search.find(q)[0].zh, want));
test('search: odd input is safe', () => {
  for (const q of ['', ' ', '?', '(', '[a', '\\', '*', '%', "'", '1', 'xyzzyq', '็', '<b>', 'a'.repeat(500)]) assert.ok(Array.isArray(search.find(q)));
  assert.ok(!search.find('ช้าง').some((c) => c.zh === '慢'));
});
